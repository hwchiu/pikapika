const { test } = require("node:test"),
  assert = require("node:assert/strict");
const {
  initializeTestEnvironment,
  assertFails,
} = require("@firebase/rules-unit-testing");
const {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  serverTimestamp,
  Timestamp,
} = require("firebase/firestore");
const fs = require("fs");
for (const mode of ["spark", "full"])
  test("friend privacy & lifecycle " + mode, async () => {
    const env = await initializeTestEnvironment({
      projectId: "demo-pikapika-" + mode,
      firestore: {
        rules: fs.readFileSync(
          mode === "spark" ? "firestore.spark.rules" : "firestore.rules",
          "utf8",
        ),
      },
    });
    try {
      const [a, b, c] = ["alice", "bob", "eve"].map((uid) =>
        env.authenticatedContext(uid).firestore(),
      );
      const id = "friendships/alice~bob",
        old = "111122223333",
        code = "444455556666";
      async function init(db, uid, code, prev) {
        const batch = writeBatch(db);
        batch.set(doc(db, "collectors/" + uid), {
          name: uid,
          open: true,
          code,
        });
        batch.set(doc(db, "friendCodes/" + code), { uid, name: uid });
        if (prev) batch.set(doc(db, "friendCodes/" + prev), { retired: true });
        await batch.commit();
      }
      await init(a, "alice", old);
      await init(b, "bob", code);
      await assertFails(getDocs(collection(c, "friendCodes")));
      await assertFails(getDoc(doc(c, "collectors/bob")));
      assert.equal(
        (await getDoc(doc(a, "friendCodes/" + code))).data().uid,
        "bob",
      );
      const req = {
        a: "alice",
        b: "bob",
        an: "alice",
        bn: "bob",
        sent: serverTimestamp(),
        accepted: false,
        code,
        ma: 0,
        mb: 0,
        fa: false,
        fb: false,
      };
      const cat = "circleViews/bob/parts/catalog",
        wish = "circleViews/bob/parts/wishes";
      for (const path of [cat, wish])
        await setDoc(doc(b, path), { values: { plush: 1 } });
      await assertFails(setDoc(doc(c, id), req));
      await assertFails(setDoc(doc(a, id), { ...req, code: old }));
      await setDoc(doc(a, id), req);
      await assertFails(
        setDoc(doc(b, "friendships/bob~alice"), {
          ...req,
          a: "bob",
          b: "alice",
          an: "bob",
          bn: "alice",
          code: old,
        }),
      );
      await assertFails(getDoc(doc(a, wish)));
      await assertFails(getDoc(doc(c, id)));
      assert.equal(
        (
          await getDocs(
            query(collection(b, "friendships"), where("b", "==", "bob")),
          )
        ).size,
        1,
      );
      await assertFails(updateDoc(doc(a, id), { accepted: true }));
      await updateDoc(doc(b, id), { accepted: true, mb: 1 });
      const move = (db, step) =>
        updateDoc(doc(db, id), {
          dealSide: "a",
          dealKey: "a_plush",
          orders: { a_plush: step },
        });
      await assertFails(move(b, 1));
      await move(a, 1);
      await assertFails(move(a, 2));
      await assertFails(
        updateDoc(doc(b, id), { orders: { a_plush: 2, b_plush: 1 } }),
      );
      await move(b, 2);
      await assertFails(move(b, 3));
      await move(a, 3);
      await assertFails(move(a, 4));
      await move(b, 4);
      await assertFails(move(a, 1));
      await getDoc(doc(a, wish));
      await assertFails(getDoc(doc(a, cat)));
      await assertFails(updateDoc(doc(a, id), { mb: 3 }));
      await assertFails(getDoc(doc(a, "users/bob/collections/plush")));
      await updateDoc(doc(b, id), { mb: 2 });
      await assertFails(getDoc(doc(a, wish)));
      await getDoc(doc(a, cat));
      await init(b, "bob", "999988887777", code);
      await assertFails(getDoc(doc(a, "friendCodes/" + code)));
      await getDoc(doc(a, cat));
      await deleteDoc(doc(a, id));
      await assertFails(getDoc(doc(a, cat)));
      await assertFails(setDoc(doc(a, id), req));
      req.code = "999988887777";
      await setDoc(doc(b, "blocks/bob/people/alice"), { name: "alice" });
      await assertFails(setDoc(doc(a, id), req));
      await deleteDoc(doc(b, "blocks/bob/people/alice"));
      await updateDoc(doc(b, "collectors/bob"), { open: false });
      await assertFails(setDoc(doc(a, id), req));
      await env.withSecurityRulesDisabled(async (ctx) =>
        setDoc(doc(ctx.firestore(), id), {
          ...req,
          sent: Timestamp.fromMillis(Date.now() - 8 * 86400000),
        }),
      );
      await assertFails(updateDoc(doc(b, id), { accepted: true }));
    } finally {
      await env.cleanup();
    }
  });
