import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { getAuth } from "firebase-admin/auth";
import { HttpsError } from "firebase-functions/v2/https";
import { randomUUID } from "node:crypto";
const projectId =
  process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
initializeApp(
  process.env.FIREBASE_CONFIG
    ? undefined
    : {
        projectId,
        storageBucket: process.env.BUCKET || projectId + ".firebasestorage.app",
      },
);
export const db = getFirestore(),
  auth = getAuth(),
  bucket = () =>
    getStorage().bucket(
      process.env.FIREBASE_STORAGE_EMULATOR_HOST
        ? "demo-pikapika.firebasestorage.app"
        : undefined,
    );
export function check(ok: unknown, msg = "Invalid input"): asserts ok {
  if (!ok) throw new HttpsError("invalid-argument", msg);
}
export function id(k: unknown): string {
  check(typeof k === "string" && /^[a-zA-Z0-9][\w-]{0,100}$/.test(k));
  return k;
}
export async function publish() {
  const version = Date.now() + "-" + randomUUID();
  const [p, r] = await Promise.all(
    ["products", "releases"].map((c) =>
      db.collection(c).where("published", "==", true).get(),
    ),
  );
  check(p.size > 0, "Empty catalog");
  const payload = JSON.stringify({
    products: p.docs.map((x) => x.data()),
    releases: r.docs.map((x) => x.data()),
  });
  await bucket()
    .file("catalog/index/" + version + ".json")
    .save(payload, {
      contentType: "application/json",
      resumable: false,
      metadata: { cacheControl: "public,max-age=31536000,immutable" },
    });
  const ref = db.doc("public/current"),
    meta = { version, count: p.size, at: Date.now() };
  await db.runTransaction(async (t) => {
    const cur = await t.get(ref);
    if ((cur.get("version") || "") < version) t.set(ref, meta);
    t.set(db.doc("catalogVersions/" + version), meta);
  });
  return meta;
}
