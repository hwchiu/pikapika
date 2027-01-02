const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
} = require("firebase/auth");
const {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  getDoc,
  setDoc,
} = require("firebase/firestore");
const {
  getStorage,
  connectStorageEmulator,
  ref,
  uploadBytes,
  getBytes,
} = require("firebase/storage");
const {
  getFunctions,
  connectFunctionsEmulator,
  httpsCallable,
} = require("firebase/functions");
const { ingest, parse } = require("../functions/lib/discovery");
const { db } = require("../functions/lib/db");
async function client(name) {
  const app = initializeApp(
    {
      apiKey: "demo-key",
      projectId: "demo-pikapika",
      storageBucket: "demo-pikapika.firebasestorage.app",
    },
    name,
  );
  const auth = getAuth(app),
    store = getFirestore(app),
    files = getStorage(app),
    fn = getFunctions(app, "asia-northeast1");
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(store, "127.0.0.1", 8080);
  connectFunctionsEmulator(fn, "127.0.0.1", 5001);
  connectStorageEmulator(files, "127.0.0.1", 9199);
  const uid = (
    await createUserWithEmailAndPassword(
      auth,
      name + Date.now() + "@example.org",
      "Test-only-2345",
    )
  ).user.uid;
  return {
    app,
    store,
    files,
    uid,
    call: async (d) => (await httpsCallable(fn, "account")(d)).data,
    manage: httpsCallable(fn, "manage"),
  };
}
test("Authentication, collection ownership, duplicate imports, item and image isolation", async (t) => {
  const a = await client("a"),
    b = await client("b");
  t.after(async () => {
    await Promise.all([deleteApp(a.app), deleteApp(b.app)]);
  });
  const pid = "sample",
    path = "users/" + a.uid + "/collections/" + pid;
  await db.doc("products/" + pid).set({ published: true });
  await a.call({ op: "init" });
  const req = {
    op: "importBatch",
    records: [{ productId: pid, status: 1, like: true }],
  };
  await a.call(req);
  await a.call(req);
  assert.equal((await getDoc(doc(a.store, path))).data().quantity, 1);
  const first = (await getDoc(doc(a.store, path))).data().firstOwnedAt;
  assert.ok(first > 0);
  for (const status of [0, 1]) {
    const changed = await a.call({ op: "status", productId: pid, status });
    assert.equal(changed.firstOwnedAt, first);
  }
  await assert.rejects(getDoc(doc(b.store, path)), /permission/i);
  await assert.rejects(
    setDoc(doc(a.store, path), { quantity: 99 }),
    /permission/i,
  );
  await assert.rejects(a.manage({ op: "publish" }), /Admin only/);
  await b.call({ op: "status", productId: pid, status: 2, uid: a.uid });
  assert.equal((await getDoc(doc(a.store, path))).data().status, 1);
  const add = { op: "add", productId: pid, itemId: "testItem", notes: "shelf" };
  assert.equal((await a.call(add)).quantity, 2);
  await assert.rejects(a.call({ ...add, op: "status", status: 0 }));
  assert.equal((await a.call({ ...add, op: "remove" })).quantity, 1);
  const file = "users/" + a.uid + "/photos/abc";
  await uploadBytes(ref(a.files, file), new Uint8Array([1, 2]), {
    contentType: "image/png",
  });
  await assert.rejects(getBytes(ref(b.files, file)), /unauthorized/);
  await a.call({ op: "delete" });
  assert.equal((await db.doc(path).get()).exists, false);
});
test("candidate replay and empty source", async () => {
  const html =
    '<a href="/item/74/"><p class="products_name">テスト専用 9283 ピカチュウ ぬいぐるみ</p></a>';
  const src = "banpresto",
    r = parse(src, html);
  assert.throws(() => parse(src, ""));
  assert.equal((await ingest(src, r)).queued, 1);
  assert.equal((await ingest(src, r)).queued, 0);
});
test("only the official catalog qualifies for automatic publication", async () => {
  const record = {
    key: "verified-example",
    name: "テスト用 ピカチュウ ぬいぐるみ 4900000000009",
    url: "https://www.pokemon.co.jp/goods/example",
    sku: "4900000000009",
    barcode: "4900000000009",
  };
  assert.equal((await ingest("pokemonJP", [record])).added, 1);
  assert.equal(
    (await ingest("pokemonJP", [{ ...record, key: "other-row" }])).added,
    0,
  );
  const { discover } = require("../functions/lib/discovery");
  const lock = db.doc("internal/discovery");
  await lock.set({ expires: Date.now() + 60000, token: "other" });
  assert.equal((await discover("overlap")).skipped, true);
  await lock.delete();
});

test("unverified or invalid identifier stays in review", async () => {
  const r = {
    key: "invalid-case",
    url: "https://www.pokemon.co.jp/goods/example",
    name: "ピカチュウ マスコット test-invalid",
    sku: "4900000000000",
    barcode: "4900000000000",
  };
  assert.equal((await ingest("pokemonJP", [r])).queued, 1);
});
