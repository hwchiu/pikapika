import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  onSnapshot,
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
const app = initializeApp(config),
  fn = getFunctions(app, "asia-northeast1");
export const auth = getAuth(app),
  db = getFirestore(app),
  storage = getStorage(app);
if (local) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(fn, "127.0.0.1", 5001);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}
export const account = httpsCallable(fn, "account"),
  manage = httpsCallable(fn, "manage", { timeout: 540000 });
export const pathURL = (path: string) =>
  (local ? "http://127.0.0.1:9199" : "https://firebasestorage.googleapis.com") +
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
  const path =
    "users/" + auth.currentUser!.uid + "/photos/" + crypto.randomUUID();
  await uploadBytes(ref(storage, path), file);
  return path;
}
export async function viewPhoto(path: string) {
  return URL.createObjectURL(await getBlob(ref(storage, path)));
}

export async function uploadCover(file: File) {
  const path = "catalog/admin/" + crypto.randomUUID();
  await uploadBytes(ref(storage, path), file);
  return path;
}
