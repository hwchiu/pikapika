import { useState, useEffect, useRef } from "react";
import { doc, runTransaction } from "firebase/firestore";
import { ownership, grace } from "../../functions/src/ownership";
import { db, auth, account, spark } from "./firebase";
import type { Row, Product } from "./main";
import { Modal, pic } from "./panels";
import "./ownership.css";

const detailed = (i: Row) =>
  [
    "photo",
    "price",
    "notes",
    "location",
    "condition",
    "tagCondition",
    "variantId",
    "acquired",
  ].some((k) => !!i[k]);
function describe(i: Row, n: number) {
  return (
    [
      i.location,
      i.acquired,
      i.condition,
      i.price,
      i.notes,
      i.photo ? "有照片" : "",
    ]
      .filter(Boolean)
      .join(" · ") || "第 " + (n + 1) + " 隻"
  );
}
async function submit(d: Row, pin: boolean) {
  if (!d.uid || d.uid !== auth.currentUser?.uid) throw Error("請重新登入");
  if (!navigator.onLine) throw Error("目前離線，連線後再試");
  if (!pin && !spark) return (await account(d)).data as Row;
  return runTransaction(db, async (tx) => {
    if (d.uid !== auth.currentUser?.uid) throw Error("請重新登入");
    const ref = (path: string) => doc(db, "users/" + d.uid + "/" + path);
    return ownership(
      {
        read: async (path) => (await tx.get(ref(path))).data(),
        set: (path, data) => {
          tx.set(ref(path), data);
        },
      },
      d,
      pin,
      Date.now(),
    );
  });
}
type Request = { p: Product; r: Row; units: Row[]; uid: string };
type Notice = { text: string; until: number; undo?: () => void; uid: string };
export function useOwnership(
  uid: string,
  records: Record<string, Row>,
  all: Row[],
  busy: boolean,
  run: (f: () => Promise<any>) => void,
  deal: (id: string) => boolean,
) {
  const [prompt, ask] = useState<Request | null>(null),
    [notice, tell] = useState<Notice | null>(null);
  const lock = useRef(false);
  useEffect(() => {
    ask(null);
    tell(null);
  }, [uid]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(
      () => tell((active) => (active === notice ? null : active)),
      notice.undo ? grace : Math.max(0, notice.until - Date.now()),
    );
    return () => clearTimeout(t);
  }, [notice]);
  function execute(
    req: Request,
    action: string,
    selection: Row[] = [],
    count = 1,
    undoId = "",
  ) {
    if (lock.current) return;
    const { p, r, uid: owner } = req;
    run(async () => {
      if (lock.current) return;
      lock.current = true;
      const user = owner || auth.currentUser?.uid || "";
      tell(null);
      const eventId = crypto.randomUUID();
      try {
        const result = await submit(
          {
            op: "ownership",
            uid: user,
            productId: p.id,
            action,
            eventId,
            revision: r.revision ?? 0,
            expected: r.quantity ?? 0,
            expectedStatus: r.status ?? 0,
            itemIds: selection.map((i) => i.id),
            versions: selection.map((i) => i.updatedAt ?? 0),
            count,
            undoId,
            ...(action === "restore"
              ? {
                  itemId: selection[0].id,
                  archiveId: selection[0].archiveOperationId,
                }
              : {}),
          },
          !!p.pin,
        );
        if (auth.currentUser?.uid !== user) return;
        ask(null);
        if (action === "remove") {
          const next = {
            ...req,
            r: {
              revision: result.revision,
              status: result.after ? 1 : result.nextStatus,
              quantity: result.after,
            },
          };
          tell({
            text:
              (result.after
                ? "已移除 1 " + (p.pin ? "枚" : "隻")
                : "已取消收藏") + (deal(p.id) ? " · 代購仍進行中" : ""),
            until: Date.now() + grace,
            uid: user,
            undo: () => execute(next, "undo", [], 1, eventId),
          });
        } else if (action === "undo" || action === "restore")
          tell({ text: "已復原收藏", until: Date.now() + 2300, uid: user });
        else tell(null);
      } catch (e) {
        ask(null);
        if (auth.currentUser?.uid === user)
          tell({
            uid: user,
            text: navigator.onLine
              ? "未完成，請確認最新收藏與連線"
              : "目前離線，連線後再試",
            until: Date.now() + 5000,
          });
      } finally {
        lock.current = false;
      }
    });
  }
  function toggle(p: Product, mode = "toggle", item?: Row) {
    const r = records[p.id] || {},
      units = all.filter((i) => i.productId === p.id && !i.archivedAt);
    const req = { p, r, units, uid };
    if (mode === "restore" && item) return execute(req, "restore", [item]);
    if (mode === "increase") return execute(req, "increase");
    if (r.status !== 1) return execute(req, "collect");
    if (!p.pin && units.length !== r.quantity) {
      tell({ uid, text: "正在同步實物，請稍後再試", until: Date.now() + 3200 });
      return;
    }
    if (
      r.quantity > 1 ||
      (p.pin ? r.notes || r.acquired : units.some(detailed))
    )
      ask(req);
    else execute(req, "remove", p.pin ? [] : units);
  }
  const bar = notice && notice.uid === uid && (
    <div className="undoBar" role="status">
      <span>{notice.text}</span>
      {notice.undo && (
        <button disabled={busy} onClick={notice.undo}>
          復原
        </button>
      )}
    </div>
  );
  const q = prompt,
    many = q && q.r.quantity > 1;
  const modal = q && q.uid === uid && (
    <Modal
      kind="removeChoice"
      label={many ? "調整收藏" : "取消收藏"}
      close={() => ask(null)}
    >
      <div className="choiceBody">
        <div className="choiceItem">
          <img src={pic(q.p)} alt="" />
          <div>
            <strong>{q.p.name}</strong>
            <small>
              已收藏 {q.r.quantity} {q.p.pin ? "枚" : "隻"}
            </small>
          </div>
        </div>
        <h2>{many ? "想移除哪一件？" : "要取消這款收藏嗎？"}</h2>
        <p>
          {q.p.pin
            ? "保留取得日期、私人故事與到訪紀錄。"
            : "照片、價格與備註會保留在收藏歷史。"}
        </p>
        {deal(q.p.id) && <p>這款仍有代購進行中，進度會保留。</p>}
        {many &&
          (q.p.pin || !q.units.some(detailed) ? (
            <button
              className="cta wide"
              disabled={busy}
              onClick={() => execute(q, "remove", q.units.slice(0, 1))}
            >
              移除一{q.p.pin ? "枚" : "隻"}
            </button>
          ) : (
            <div className="unitList">
              {q.units.map((v, i) => (
                <button
                  key={v.id}
                  disabled={busy}
                  onClick={() => execute(q, "remove", [v])}
                >
                  <b>#{i + 1}</b>
                  <span>{describe(v, i)}</span>
                  <strong>移除</strong>
                </button>
              ))}
            </div>
          ))}
        <button
          className={many ? "removeAll" : "cta wide"}
          disabled={busy}
          onClick={() => execute(q, "remove", q.units, q.r.quantity)}
        >
          {many ? "取消整款收藏" : "取消收藏並保留紀錄"}
        </button>
        <button className="keep" onClick={() => ask(null)}>
          返回
        </button>
      </div>
    </Modal>
  );
  return { toggle, bar, modal };
}

export function CollectionBar({
  p,
  row,
  act,
  busy,
  member,
}: {
  p: Product;
  row: Row;
  act: (id: string, op: string, d: Row) => void;
  busy: boolean;
  member: boolean;
}) {
  const owned = row.status === 1;
  return (
    <div className="actions collectionBar">
      <button
        className="want"
        aria-label="願望清單"
        aria-pressed={!!row.like}
        disabled={busy}
        onClick={() => act(p.id, "wish", { like: !row.like })}
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          stroke="currentColor"
          strokeWidth="1.8"
          fill={row.like ? "currentColor" : "none"}
        >
          <path d="M12 21S2 14 2 8.5C2 3 9 1 12 6c3-5 10-3 10 2.5C22 14 12 21 12 21Z" />
        </svg>
      </button>
      <button
        className="wide cta"
        aria-pressed={owned}
        aria-label={owned ? "取消收藏" : "加入收藏"}
        disabled={busy}
        onClick={() => act(p.id, "toggle", {})}
      >
        {owned
          ? "✓ 已收藏" + (row.quantity > 1 ? " ×" + row.quantity : "")
          : member
            ? "＋ 加入收藏"
            : "登入並收藏"}
      </button>
    </div>
  );
}
