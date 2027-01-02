import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, deleteUser } from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  onSnapshot,
  setDoc,
  addDoc,
  getDocs,
  query,
  where,
  runTransaction,
  writeBatch,
} from "firebase/firestore";
import {
  getFunctions,
  connectFunctionsEmulator,
  httpsCallable,
} from "firebase/functions";
import {
  getStorage,
  connectStorageEmulator,
  ref,
  getBlob,
  uploadBytes,
} from "firebase/storage";
const local = import.meta.env.VITE_EMULATORS === "1";
export const spark = import.meta.env.VITE_SPARK_MODE === "1";
const config = local
  ? {
      projectId: "demo-pikapika",
      authDomain: "localhost",
      apiKey: "demo-key",
      storageBucket: "demo-pikapika.firebasestorage.app",
    }
  : JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG || "{}");
if (!config.projectId)
  throw Error("Set VITE_FIREBASE_CONFIG or VITE_EMULATORS=1");
const app = initializeApp(config);
export const auth = getAuth(app),
  db = getFirestore(app);
const fn = spark ? null : getFunctions(app, "asia-northeast1");
export const storage = spark ? null : getStorage(app);
if (local) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  if (fn) connectFunctionsEmulator(fn, "127.0.0.1", 5001);
  if (storage) connectStorageEmulator(storage, "127.0.0.1", 9199);
}
const checkId = (k: unknown): string => {
  if (typeof k !== "string" || !/^[a-zA-Z0-9][\w-]{0,100}$/.test(k))
    throw Error("Invalid input");
  return k;
};
const ITEM_FIELDS = [
  "location",
  "notes",
  "condition",
  "acquired",
  "price",
  "currency",
  "tagCondition",
  "variantId",
  "photo",
] as const;
async function sparkMutate(uid: string, d: Record<string, any>) {
  const userRef = doc(db, "users", uid);
  const pid = checkId(d.productId);
  const colRef = doc(db, "users", uid, "collections", pid);
  const itemsCol = collection(db, "users", uid, "items");
  const key = d.itemId ? checkId(d.itemId) : crypto.randomUUID();
  const itemRef = doc(itemsCol, key);
  const wishRef = doc(db, "users", uid, "wishlist", pid);
  const now = Date.now();
  const needsItemLookup =
    d.op !== "add" &&
    d.op !== "edit" &&
    d.op !== "remove" &&
    d.op !== "wish" &&
    d.status !== 1;
  const candidateItems = needsItemLookup
    ? (
        await getDocs(query(itemsCol, where("productId", "==", pid)))
      ).docs.filter((x) => !x.data().archivedAt)
    : [];
  return runTransaction(db, async (t) => {
    const cSnap = await t.get(colRef);
    const cur = cSnap.data() || {};
    let status: number = cur.status || 0;
    let like: boolean = !!cur.like;
    let quantity: number = cur.quantity || 0;
    if (d.op === "add" || d.op === "edit" || d.op === "remove") {
      const prev = await t.get(itemRef);
      if (d.op === "add") {
        if (prev.exists()) throw Error("Invalid input");
        quantity++;
        status = 1;
      } else if (prev.data()?.productId !== pid || prev.data()?.archivedAt) {
        throw Error("Invalid input");
      }
      if (d.op === "remove") {
        t.update(itemRef, {
          archivedAt: now,
          archiveOperationId: crypto.randomUUID(),
        });
        if (--quantity === 0) status = 0;
      } else {
        const fields: Record<string, string> = {};
        for (const k of ITEM_FIELDS) {
          if (d[k] != null) {
            if (typeof d[k] !== "string" || d[k].length > 500)
              throw Error("欄位格式或長度不符（上限 500 字）");
            fields[k] = d[k];
          }
        }
        t.set(
          itemRef,
          { ...fields, productId: pid, updatedAt: now },
          { merge: true },
        );
      }
    } else {
      if (!["status", "wish", "import"].includes(d.op))
        throw Error("Invalid input");
      if (d.op !== "wish") {
        if (![0, 1, 2].includes(d.status)) throw Error("Invalid input");
        if (d.op !== "import" || !status) {
          if (d.status === 1 && !quantity) {
            t.set(itemRef, { productId: pid, updatedAt: now });
            quantity = 1;
          }
          if (d.status !== 1 && quantity) {
            if (candidateItems.length !== 1)
              throw Error("請先從實物清單移除有紀錄的娃娃");
            const onlySnap = await t.get(candidateItems[0].ref);
            const data = onlySnap.data();
            if (!data || Object.keys(data).length !== 2)
              throw Error("請先從實物清單移除有紀錄的娃娃");
            t.update(onlySnap.ref, {
              archivedAt: now,
              archiveOperationId: crypto.randomUUID(),
            });
            quantity = 0;
          }
          status = d.status;
        }
      }
      if (d.op === "wish") {
        if (typeof d.like !== "boolean") throw Error("Invalid input");
        like = d.like;
      }
      if (d.op === "import" && d.like === true) like = true;
    }
    // Preserve the first encounter even when quantity drops to zero.
    // Legacy owners have no reliable acquisition date.
    const prior = cur;
    const firstOwnedAt =
      prior.firstOwnedAt ??
      (prior.pendingAt != null
        ? undefined
        : prior.status === 1
          ? 0
          : status === 1
            ? now
            : undefined);
    const entry = {
      ...prior,
      revision: (prior.revision ?? 0) + (d.op === "wish" ? 0 : 1),
      productId: pid,
      status,
      quantity,
      like,
      updatedAt: now,
      ...(firstOwnedAt === undefined ? {} : { firstOwnedAt }),
    };
    t.set(colRef, entry);
    if (like) t.set(wishRef, { productId: pid });
    else t.delete(wishRef);
    t.set(userRef, { updatedAt: now }, { merge: true });
    return entry;
  });
}
async function sparkAccount(d: Record<string, any>) {
  const user = auth.currentUser;
  if (!user) throw Error("請登入");
  const uid = user.uid;
  const userRef = doc(db, "users", uid);
  if (d.op === "init") {
    await setDoc(userRef, { lastLogin: Date.now() }, { merge: true });
    return { data: true };
  }
  if (d.op === "delete") {
    const token = await user.getIdTokenResult();
    if (Date.now() / 1000 - Date.parse(token.authTime) / 1000 > 300)
      throw Error("請重新登入後刪除");
    await runTransaction(db, async (tx) => {
      const ref = doc(db, "collectors", uid),
        current = await tx.get(ref);
      if (current.exists()) {
        tx.set(doc(db, "friendCodes", current.get("code")), { retired: true });
        tx.delete(ref);
      }
    });
    for (const source of [
      query(collection(db, "friendships"), where("a", "==", uid)),
      query(collection(db, "friendships"), where("b", "==", uid)),
      collection(db, "blocks", uid, "people"),
    ]) {
      const rows = await getDocs(source);
      for (let i = 0; i < rows.size; i += 400) {
        const batch = writeBatch(db);
        for (const d of rows.docs.slice(i, i + 400)) batch.delete(d.ref);
        await batch.commit();
      }
    }
    await writeBatch(db)
      .delete(doc(db, "circleViews", uid, "parts", "pinCatalog"))
      .delete(doc(db, "circleViews", uid, "parts", "pinWishes"))
      .delete(doc(db, "circleViews", uid, "parts", "catalog"))
      .delete(doc(db, "circleViews", uid, "parts", "wishes"))
      .commit();
    for (const sub of [
      "collections",
      "items",
      "collectionEvents",
      "wishlist",
      "imports",
      "pinCollection",
      "visits",
      "showcases",
    ]) {
      const snap = await getDocs(collection(db, "users", uid, sub));
      for (let i = 0; i < snap.docs.length; i += 400) {
        const batch = writeBatch(db);
        snap.docs.slice(i, i + 400).forEach((x) => batch.delete(x.ref));
        await batch.commit();
      }
    }
    await writeBatch(db).delete(userRef).commit();
    await deleteUser(user);
    return { data: true };
  }
  if (d.op === "importBatch") {
    if (!Array.isArray(d.records) || d.records.length > 30)
      throw Error("Invalid input");
    for (const x of d.records) await sparkMutate(uid, { ...x, op: "import" });
    await addDoc(collection(db, "users", uid, "imports"), {
      at: Date.now(),
      count: d.records.length,
    });
    return { data: true };
  }
  return { data: await sparkMutate(uid, d) };
}
export const account = spark ? sparkAccount : httpsCallable(fn!, "account");
export const manage = spark
  ? async (_d: any) => {
      throw Error("純免費版（Spark）不支援雲端管理後台與自動排程");
    }
  : httpsCallable(fn!, "manage", { timeout: 540000 });
export const pathURL = (path: string) =>
  spark
    ? "/" + path.replace(/^\/+/, "")
    : (local
        ? "http://127.0.0.1:9199"
        : "https://firebasestorage.googleapis.com") +
      "/v0/b/" +
      config.storageBucket +
      "/o/" +
      encodeURIComponent(path) +
      "?alt=media";
export async function fileJSON(path: string) {
  const r = await fetch(pathURL(path));
  if (!r.ok) throw Error("無法下載型錄");
  return r.json();
}
export function subscribe(cb: (rows: any) => void, fail: (e: Error) => void) {
  if (spark) {
    let active = true;
    fileJSON("catalog/index/current.json")
      .then((data) => {
        if (active) cb(data);
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }
  let last = "";
  return onSnapshot(
    doc(db, "public/current"),
    (s) => {
      if (!s.exists()) return fail(Error("尚未初始化型錄"));
      const v = (last = s.get("version"));
      fileJSON("catalog/index/" + v + ".json")
        .then((data) => {
          if (v === last) cb(data);
        })
        .catch(fail);
    },
    fail,
  );
}
export const listen = (
  path: string,
  cb: (rows: any[]) => void,
  fail: (e: Error) => void,
) =>
  onSnapshot(
    collection(db, path),
    (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
    fail,
  );
export async function upload(file: File) {
  if (!storage) throw Error("純免費版（Spark）暫不支援上傳實物照片");
  const path =
    "users/" + auth.currentUser!.uid + "/photos/" + crypto.randomUUID();
  await uploadBytes(ref(storage, path), file);
  return path;
}
export async function viewPhoto(path: string) {
  if (!storage) throw Error("純免費版（Spark）未啟用雲端儲存");
  return URL.createObjectURL(await getBlob(ref(storage, path)));
}
export async function uploadCover(file: File) {
  if (!storage) throw Error("純免費版（Spark）未啟用雲端儲存");
  const path = "catalog/admin/" + crypto.randomUUID();
  await uploadBytes(ref(storage, path), file);
  return path;
}
