import {eraseCircle} from "./social";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { db, auth, bucket, id, check, publish } from "./db";
import { mutate } from "./collection";
import { discover, product, sources } from "./discovery";
import { randomUUID } from "node:crypto";
const region = "asia-northeast1";
export const account = onCall(
  { region, maxInstances: 5, timeoutSeconds: 120 },
  async (req) => {
    if (!req.auth) throw new HttpsError("unauthenticated", "請登入");
    const uid = req.auth.uid,
      d = req.data,
      user = db.doc("users/" + uid);
    const principal = await auth.getUser(uid);
    if (principal.disabled)
      throw new HttpsError("permission-denied", "帳號已停用");
    if (d.op === "delete") {
      if (Date.now() / 1000 - req.auth.token.auth_time > 300)
        throw new HttpsError("failed-precondition", "請重新登入後刪除");
      await user.set({ deleting: true }, { merge: true });
      await eraseCircle(uid);
      await bucket().deleteFiles({ prefix: "users/" + uid + "/" });
      await db.recursiveDelete(user);
      await auth.deleteUser(uid);
      return true;
    }
    if (d.op === "init") {
      await user.set({ lastLogin: Date.now() }, { merge: true });
      return true;
    }
    if (d.op === "importBatch") {
      check(Array.isArray(d.records) && d.records.length <= 30);
      for (const x of d.records) await mutate(uid, { ...x, op: "import" });
      await user
        .collection("imports")
        .add({ at: Date.now(), count: d.records.length });
      return true;
    }
    return mutate(uid, d);
  },
);
export const manage = onCall(
  { region, timeoutSeconds: 540, maxInstances: 2, memory: "1GiB" },
  async (req) => {
    if (req.auth?.token.admin !== true)
      throw new HttpsError("permission-denied", "Admin only");
    const d = req.data,
      uid = req.auth.uid;
    if (d.op === "scan") {
      check(!d.source || sources.includes(d.source));
      return discover(randomUUID(), d.source);
    }
    if (d.op === "publish") return publish();
    const key = id(d.id);
    await db.runTransaction(async (t) => {
      const ref = db.doc("candidates/" + key),
        p = db.doc("products/" + key);
      if (d.op === "source") {
        check(sources.includes(key) && typeof d.enabled === "boolean");
        t.set(db.doc("sources/" + key), { enabled: d.enabled });
      } else if (d.op === "release") {
        check(
          (await t.get(p)).exists &&
            /^https:\/\//.test(d.url) &&
            typeof d.method === "string" &&
            d.method.trim() &&
            Number.isFinite(Date.parse(d.date)),
        );
        t.set(db.doc("releases/" + key), {
          method: d.method,
          url: d.url,
          date: d.date,
          published: true,
          productId: key,
        });
      } else if (d.op === "restore") {
        t.update(p, { published: true });
      } else if (d.op === "edit") {
        check(
          typeof d.name === "string" &&
            d.name.trim() &&
            d.name.length < 200 &&
            typeof d.published === "boolean",
        );
        if (d.image)
          check(
            typeof d.image === "string" &&
              /^catalog\/admin\/[a-f0-9-]{36}$/.test(d.image),
          );
        t.update(p, {
          name: d.name,
          published: d.published,
          ...(d.image ? { image: d.image } : {}),
        });
      } else {
        const c = await t.get(ref);
        check(
          c.get("status") === "pending" &&
            ["approve", "reject", "merge"].includes(d.op),
        );
        if (d.op === "merge") {
          const target = id(d.target);
          check((await t.get(db.doc("products/" + target))).exists);
          t.set(db.doc("mergeHistory/" + key), {
            target,
            source: c.get("url"),
            uid,
          });
          t.set(db.doc("productSources/" + key), {
            productId: target,
            url: c.get("url"),
          });
        }
        if (d.op === "approve") {
          check(
            typeof d.name === "string" && d.name.trim() && d.name.length < 200,
          );
          t.create(p, product(key, { ...c.data(), name: d.name }));
        }
        t.update(ref, { status: d.op, reviewedBy: uid });
      }
      t.create(db.collection("auditLogs").doc(), {
        uid,
        key,
        action: d.op,
        at: Date.now(),
      });
    });
    return ["release", "edit", "approve", "restore"].includes(d.op)
      ? publish()
      : true;
  },
);
export const weeklyDiscovery = onSchedule(
  {
    region,
    schedule: "0 6 * * 1",
    timeZone: "Asia/Taipei",
    retryCount: 2,
    timeoutSeconds: 540,
    memory: "1GiB",
    maxInstances: 1,
  },
  async (ev) => {
    const r = await discover(ev.scheduleTime.slice(0, 10));
    if (r.status === "partial") throw Error("Discovery incomplete");
  },
);
