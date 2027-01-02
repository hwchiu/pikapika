import { useEffect, useState } from "react";
import {
  collection,
  doc,
  query,
  where,
  onSnapshot,
  getDocFromServer,
  getDocsFromServer,
  type QuerySnapshot,
  type WriteBatch,
  serverTimestamp,
  writeBatch,
  runTransaction,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { Hub, type Deal } from "./Hub";
import { type Card, type Person, type Model } from "./Circle";
import { pic } from "./panels";
import type { Product } from "./main";

// Never copy the source document. Only these two fields can enter a shared view.
function project(snap: QuerySnapshot) {
  const catalog: Record<string, number> = {},
    wishes: Record<string, true> = {};
  for (const d of snap.docs) {
    const { status, like } = d.data();
    if (status === 1 || status === 2) catalog[d.id] = status;
    if (like === true) wishes[d.id] = true;
  }

  return { catalog, wishes };
}
const week = 604800000;
type Parts = Record<string, Record<string, number | true>>;
function makeCode() {
  return Array.from(crypto.getRandomValues(new Uint32Array(3)), (x) =>
    String(x % 10000).padStart(4, "0"),
  ).join("");
}
export function useCircle(uid = "", pins = false) {
  const prefix = pins ? "p" : "m",
    source = pins ? "pinCollection" : "collections";
  const paths = pins ? ["pinWishes", "pinCatalog"] : ["wishes", "catalog"];
  const publish = (batch: WriteBatch, snap: QuerySnapshot) => {
    const { catalog, wishes } = project(snap);
    for (const [i, values] of [wishes, catalog].entries())
      batch.set(doc(db, "circleViews", uid, "parts", paths[i]), { values });
  };
  const [owner, O] = useState(""),
    [card, C] = useState<Card>(),
    [groups, G] = useState<Record<string, Person[]>>({}),
    [parts, P] = useState<Parts>({}),
    [error, E] = useState(""),
    [selected, V] = useState("");
  useEffect(() => {
    O(uid + prefix);
    C(undefined);
    G({});
    P({});
    E("");
    V("");
    if (!uid) return;
    const fail = () => E("好友圈暫時無法同步，請重新整理。");
    const update = (k: string, v: Person[]) => G((old) => ({ ...old, [k]: v }));
    const stops = [
      onSnapshot(
        doc(db, "collectors", uid),
        (snap) => C(snap.data() as Card | undefined),
        fail,
      ),
      onSnapshot(
        collection(db, "blocks", uid, "people"),
        (snap) =>
          update(
            "blocks",
            snap.docs.map((d) => ({
              uid: d.id,
              kind: "blocked",
              name: d.get("name"),
            })),
          ),
        fail,
      ),
    ];
    for (const side of ["a", "b"]) {
      const peer = side === "a" ? "b" : "a";
      let timer = 0;
      stops.push(
        () => clearTimeout(timer),
        onSnapshot(
          query(collection(db, "friendships"), where(side, "==", uid)),
          { includeMetadataChanges: true },
          (snap) => {
            clearTimeout(timer);
            if (snap.metadata.fromCache || snap.metadata.hasPendingWrites)
              return;
            const rows: Person[] = [];
            let delay = Infinity;
            for (const d of snap.docs) {
              const r = d.data(),
                expires = r.accepted ? undefined : r.sent.toMillis() + week;
              if (expires && expires <= Date.now()) {
                // Recheck so a stale snapshot cannot remove a newly accepted friend.
                runTransaction(db, async (tx) => {
                  const v = (await tx.get(d.ref)).data();
                  if (v && !v.accepted && v.sent.isEqual(r.sent))
                    tx.delete(d.ref);
                }).catch(() => {});
                continue;
              }
              if (expires) delay = Math.min(delay, expires - Date.now());
              rows.push({
                uid: r[peer],
                id: d.id,
                orders: r.orders,
                name: r[peer + "n"],
                kind: r.accepted ? "friend" : side === "a" ? "out" : "in",
                mask: r[prefix + side] || 0,
                access: r[prefix + peer] || 0,
                follow: r["f" + side],
                expires,
              });
            }
            update(side, rows);
            if (isFinite(delay))
              timer = window.setTimeout(
                () => {
                  for (const row of rows)
                    if (row.expires && row.expires <= Date.now()) expire(row);
                },
                Math.max(1, delay + 50),
              );
          },
          () => {
            update(side, []);
            fail();
          },
        ),
      );
    }
    return () => stops.forEach((f) => f());
  }, [uid, pins]);
  const people = owner === uid + prefix ? Object.values(groups).flat() : [];
  const sharing = people.some((p) => p.mask);
  useEffect(() => {
    if (!sharing || !uid) return;
    let prev = "";
    return onSnapshot(
      collection(db, "users", uid, source),
      { includeMetadataChanges: true },
      (snap) => {
        if (
          snap.metadata.fromCache ||
          snap.metadata.hasPendingWrites ||
          auth.currentUser?.uid !== uid
        )
          return;
        const { catalog, wishes } = project(snap);
        const hash = JSON.stringify([catalog, wishes]);
        if (hash === prev) return;
        prev = hash;
        const batch = writeBatch(db);
        publish(batch, snap);
        batch.commit().catch(() => {
          prev = "";
          E("分享資料同步失敗，請重新整理。");
        });
      },
      () => E("無法讀取自己的收藏。"),
    );
  }, [uid, sharing, pins]);
  const wanted = people
    .flatMap((p) =>
      paths
        .filter((_, i) => p.kind === "friend" && (p.access || 0) & (i + 1))
        .map((part) => p.uid + "/" + part),
    )
    .sort();
  const key = JSON.stringify(wanted);
  useEffect(() => {
    P({});
    const stops = (JSON.parse(key) as string[]).map((k) => {
      const [peer, part] = k.split("/");
      const clear = () =>
        P((old) => {
          const next = { ...old };
          delete next[k];
          return next;
        });
      return onSnapshot(
        doc(db, "circleViews", peer, "parts", part),
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.fromCache || !snap.exists()) return clear();
          P((old) => ({ ...old, [k]: snap.get("values") }));
        },
        clear,
      );
    });
    return () => stops.forEach((f) => f());
  }, [uid, key]);
  const model: Model = {
    card: owner === uid + prefix ? card : undefined,
    error,
    people,
    view: (p) => V(p.uid),
    async lookup(code) {
      const snap = await getDocFromServer(doc(db, "friendCodes", code));
      if (!snap.exists()) throw Error();
      return { uid: snap.get("uid"), name: snap.get("name"), code };
    },
    async act(op, p, value) {
      E("");
      if (!uid || auth.currentUser?.uid !== uid) throw Error();
      const mine = doc(db, "collectors", uid);
      if (op === "init" || op === "rotate") {
        const code = makeCode();
        return runTransaction(db, async (tx) => {
          const old = (await tx.get(mine)).data();
          if (op === "init" && old) return;
          if (op === "rotate" && !old) throw Error();
          const name = old?.name ?? value;
          if (old) tx.set(doc(db, "friendCodes", old.code), { retired: true });
          tx.set(mine, { name, code, open: old?.open ?? true });
          tx.set(doc(db, "friendCodes", code), { name, uid });
        });
      }
      const batch = writeBatch(db);
      if (op === "pause") batch.update(mine, { open: !card?.open });
      else if (p) {
        const ref = doc(db, "friendships", p.id || uid + "~" + p.uid),
          block = doc(db, "blocks", uid, "people", p.uid);
        const side = p.id?.startsWith(uid + "~") ? "a" : "b";
        if (op === "send")
          batch.set(ref, {
            a: uid,
            b: p.uid,
            an: card!.name,
            bn: p.name,
            sent: serverTimestamp(),
            accepted: false,
            code: p.code,
            ma: 0,
            mb: 0,
            fa: false,
            fb: false,
          });
        if (op === "accept") batch.update(ref, { accepted: true });
        if (op === "share") {
          // Publish a fresh snapshot in the same commit as a new grant.
          if (Number(value) & ~(p.mask || 0)) {
            const snap = await getDocsFromServer(
              collection(db, "users", uid, source),
            );
            publish(batch, snap);
          }
          batch.update(ref, { [prefix + side]: value });
        }
        if (op === "follow") batch.update(ref, { ["f" + side]: !p.follow });
        if (op === "delete" || op === "block") batch.delete(ref);
        if (op === "block") batch.set(block, { name: p.name });
        if (op === "unblock") batch.delete(block);
      }
      await batch.commit();
    },
  };
  const values = (p: Person, n: number) =>
    (p.access || 0) & n ? parts[p.uid + "/" + paths[n - 1]] : undefined;
  const status = (p: Person, id: string) => {
    const w = values(p, 1),
      c = values(p, 2);
    return [
      w
        ? w[id]
          ? "在願望清單"
          : "未列入願望"
        : (p.access || 0) & 1
          ? "願望同步中"
          : "",
      c
        ? c[id] === 1
          ? "已擁有"
          : c[id] === 2
            ? "未擁有"
            : "尚未確認"
        : (p.access || 0) & 2
          ? "圖鑑同步中"
          : "收藏未分享",
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return {
    model,
    selected,
    back: () => V(""),
    status,
    values,
    following: people.filter((p) => p.kind === "friend" && p.follow),
    count: people.filter((p) => p.kind === "in").length,
  };
}
async function expire(p: Person) {
  const ref = doc(db, "friendships", p.id!);
  await runTransaction(db, async (tx) => {
    const r = (await tx.get(ref)).data();
    if (r && !r.accepted && r.sent.toMillis() + week <= Date.now())
      tx.delete(ref);
  }).catch(() => {});
}
type Social = ReturnType<typeof useCircle>;
export function FriendPage({
  social: s,
  personalRecords,
  products,
  choose,
}: {
  social: Social;
  personalRecords: Record<string, any>;
  products: Product[];
  choose: (id: string) => void;
}) {
  const owner = auth.currentUser?.uid || "";
  const side = (p: Person) => (p.id?.startsWith(owner + "~") ? "a" : "b");
  const deals: Deal[] = s.model.people.flatMap((p) =>
    Object.entries(p.orders || {})
      .filter(([k]) => products.some((x) => x.id === k.slice(2)))
      .map(([k, step]) => ({
        uid: p.uid,
        pid: k.slice(2),
        incoming: k[0] !== side(p),
        step,
      })),
  );
  async function update(d: Deal, next: number) {
    const p = s.model.people.find(
      (p) => p.kind === "friend" && p.uid === d.uid,
    );
    if (!p?.id) throw Error();
    const buyer = d.incoming ? (side(p) === "a" ? "b" : "a") : side(p);
    const k = buyer + "_" + d.pid;
    const ref = doc(db, "friendships", p.id);
    await runTransaction(db, async (tx) => {
      const old = (await tx.get(ref)).data();
      if (!old?.accepted || (old.orders?.[k] || 0) !== d.step) throw Error();
      tx.update(ref, { dealSide: buyer, dealKey: k, ["orders." + k]: next });
    });
  }
  return (
    <Hub
      m={s.model}
      preview={personalRecords}
      owner={owner}
      items={products}
      photo={pic}
      values={s.values}
      open={choose}
      deals={deals}
      update={update}
    />
  );
}
