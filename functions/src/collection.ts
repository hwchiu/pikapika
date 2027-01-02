import { db, check, id } from "./db";
import { ownership } from "./ownership";
import { randomUUID } from "node:crypto";
export async function mutate(uid: string, d: any) {
  const user = db.doc("users/" + uid),
    pid = id(d.productId),
    ref = user.collection("collections").doc(pid);
  const now = Date.now(),
    key = d.itemId ? id(d.itemId) : randomUUID();
  return db.runTransaction(async (t) => {
    const [u, p, c] = await t.getAll(user, db.doc("products/" + pid), ref);
    check(!u.get("deleting") && p.get("published") === true, "Unavailable");
    if (d.op === "ownership") {
      check(d.uid === uid);
      try {
        return await ownership(
          {
            read: async (path) =>
              (await t.get(user.firestore.doc(user.path + "/" + path))).data(),
            set: (path, data) => {
              t.set(user.firestore.doc(user.path + "/" + path), data);
            },
          },
          d,
          false,
          Date.now(),
        );
      } catch (e) {
        check(false, "收藏已變更，請重新確認");
        throw e;
      }
    }
    let { status = 0, like = false, quantity = 0 } = c.data() || {};
    const items = user.collection("items"),
      item = items.doc(key);
    if (d.op === "add" || d.op === "edit" || d.op === "remove") {
      const prev = await t.get(item);
      if (d.op === "add") {
        check(!prev.exists);
        quantity++;
        status = 1;
      } else check(prev.get("productId") === pid && !prev.get("archivedAt"));
      if (d.op === "remove") {
        t.update(item, { archivedAt: now, archiveOperationId: randomUUID() });
        if (--quantity === 0) status = 0;
      } else {
        let fields: Record<string, string> = {};
        for (const k of [
          "location",
          "notes",
          "condition",
          "acquired",
          "price",
          "currency",
          "tagCondition",
          "variantId",
          "photo",
        ])
          if (d[k] != null) {
            check(typeof d[k] === "string" && d[k].length <= 500);
            fields[k] = d[k];
          }
        if (fields.photo)
          check(
            fields.photo.startsWith("users/" + uid + "/photos/") &&
              /^users\/[^/]+\/photos\/[\w-]+$/.test(fields.photo),
          );
        t.set(
          item,
          { ...fields, productId: pid, updatedAt: now },
          { merge: true },
        );
      }
    } else {
      check(["status", "wish", "import"].includes(d.op));
      if (d.op !== "wish") {
        check([0, 1, 2].includes(d.status));
        if (d.op !== "import" || !status) {
          if (d.status === 1 && !quantity) {
            t.create(item, { productId: pid, updatedAt: now });
            quantity = 1;
          }
          if (d.status !== 1 && quantity) {
            const owned = (
              await t.get(items.where("productId", "==", pid))
            ).docs.filter((x) => !x.get("archivedAt"));
            check(
              owned.length === 1 && Object.keys(owned[0].data()).length === 2,
              "請先從實物清單移除有紀錄的娃娃",
            );
            t.update(owned[0].ref, {
              archivedAt: now,
              archiveOperationId: randomUUID(),
            });
            quantity = 0;
          }
          status = d.status;
        }
      }
      if (d.op === "wish") {
        check(typeof d.like === "boolean");
        like = d.like;
      }
      if (d.op === "import" && d.like === true) like = true;
    }
    // Preserve the first encounter even when quantity drops to zero.
    // Legacy owners have no reliable acquisition date.
    const prior = c.data() || {};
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
    t.set(ref, entry);
    const wish = user.collection("wishlist").doc(pid);
    if (like) t.set(wish, { productId: pid });
    else t.delete(wish);
    t.set(user, { updatedAt: now }, { merge: true });
    return entry;
  });
}
