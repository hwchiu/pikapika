import { db } from "./db";

// Revoke discovery and both sharing directions before the account is removed.
export async function eraseCircle(uid: string) {
  const card = db.doc("collectors/" + uid);
  await db.runTransaction(async (tx) => {
    const row = await tx.get(card);
    if (row.exists) {
      tx.set(db.doc("friendCodes/" + row.get("code")), { retired: true });
      tx.delete(card);
    }
  });
  for (const key of ["a", "b"]) {
    const edges = await db
      .collection("friendships")
      .where(key, "==", uid)
      .get();
    for (const edge of edges.docs) await edge.ref.delete();
  }
  await db.recursiveDelete(db.doc("circleViews/" + uid));
  await db.recursiveDelete(db.doc("blocks/" + uid));
}
