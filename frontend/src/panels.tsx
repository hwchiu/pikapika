import React, { useRef, useEffect, useState as state } from "react";
import { spark, account, viewPhoto, upload, pathURL } from "./firebase";

import type { Product, Row } from "./main";
export const pic = (p: Product) =>
  p.pin ? p.image : p.image ? pathURL(p.image) : "/book.svg";
export const date = (s: string) =>
  s === "TBA" || !s
    ? "待確認"
    : s.includes("T")
      ? new Date(s).toLocaleString("zh-TW", { timeZoneName: "short" })
      : s;
export function Modal({
  kind,
  label,
  close,
  children,
}: {
  kind: string;
  label: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = el.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={"panel " + kind}
      aria-label={label}
      ref={el}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target !== el.current) return;
        const r = el.current!.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          close();
      }}
    >
      <div className="panelBar">
        <strong>{kind === "product" ? "商品詳情" : label}</strong>
        <button className="dismiss" aria-label="關閉" onClick={close}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Copy({ code }: { code: string }) {
  const [msg, M] = state("複製");
  return (
    <button
      className="link"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          M("已複製");
        } catch {
          M("請手動複製");
        }
      }}
    >
      {msg}
    </button>
  );
}
function Countdown({ when }: { when: string }) {
  const [now, N] = state(Date.now());
  const left = Date.parse(when) - now;
  useEffect(() => {
    if (!when.includes("T") || !(left > 0)) return;
    const t = setTimeout(() => N(Date.now()), Math.min(left, 60000));
    return () => clearTimeout(t);
  }, [now, when]);
  if (!when.includes("T") || !(left > 0)) return null;
  const mins = Math.ceil(left / 60000);
  return (
    <b>
      距開賣 {Math.floor(mins / 1440)} 天 {Math.floor(mins / 60) % 24} 小時{" "}
      {mins % 60} 分鐘
    </b>
  );
}
function variants(p: Product, all: Product[]) {
  // Cross-family links need matching series, market, date and base name.
  const stem = (v: Product) => v.name.replace(/[♂♀]|吊飾|標準娃娃|\s/g, "");
  const siblings = all.filter(
    (v) =>
      v.family === p.family ||
      (p.series &&
        p.series === v.series &&
        p.date === v.date &&
        p.country === v.country &&
        stem(v) === stem(p)),
  );
  return siblings.sort(
    (a, b) =>
      Number(a.size === "吊飾") - Number(b.size === "吊飾") ||
      a.name.localeCompare(b.name, "zh-Hant"),
  );
}
export function Detail({
  p,
  all,
  sale,
  records,
  items,
  member,
  choose,
  search,
  act,
  busy,
  message,
  children,
}: {
  p: Product;
  all: Product[];
  sale?: Row;
  records: Record<string, Row>;
  items: Row[];
  member: boolean;
  choose: (id: string) => void;
  search: (t: string) => void;
  act: (id: string, op: string, rest: Row) => void;
  busy: boolean;
  message: string;
  children: React.ReactNode;
}) {
  const [zoom, Z] = state(false),
    [edit, E] = state<Row | null>(null),
    [open, O] = state(false);
  const list = useRef<HTMLDetailsElement>(null);
  const rec = records[p.id],
    owned = rec?.status === 1,
    missing = rec?.status === 2;
  const variantsList = React.useMemo(() => variants(p, all), [p, all]);
  const unit = (v: Product) => (v.size === "標準" ? "標準娃娃" : v.size);
  const label = (v: Product) =>
    [v.name.match(/[♂♀]/)?.[0], unit(v)].filter(Boolean).join(" ");
  const status = (id: string) =>
    ["尚未確認", "已收藏", "未擁有"][records[id]?.status || 0];
  const manage = () => {
    O(true);
    requestAnimationFrame(() =>
      list.current?.scrollIntoView({ block: "nearest" }),
    );
  };
  const add = () => {
    act(p.id, "add", { itemId: crypto.randomUUID() });
    manage();
  };
  const upcoming =
    sale &&
    (sale.date.includes("T")
      ? Date.parse(sale.date) > Date.now()
      : sale.date >= new Date().toISOString().slice(0, 10));
  const notice = sale && (
    <div className="notice">
      <Countdown when={sale.date} />
      <p>
        {date(sale.date)}
        <br />
        {sale.method}
      </p>
      <a target="_blank" rel="noreferrer" href={sale.url}>
        查看發售公告 ↗
      </a>
    </div>
  );
  return (
    <>
      <div className="productScroll">
        <div className="visual">
          <button
            className="enlarge"
            aria-label="放大商品圖片"
            onClick={() => Z(true)}
          >
            <img src={pic(p)} alt={p.name} />
          </button>
          <button
            className="wish"
            aria-label="願望清單"
            disabled={busy}
            aria-pressed={!!rec?.like}
            onClick={() => act(p.id, "wish", { like: !rec?.like })}
          >
            <svg
              viewBox="0 0 24 24"
              width="23"
              height="23"
              stroke="currentColor"
              strokeWidth="1.7"
              fill={rec?.like ? "currentColor" : "none"}
            >
              <path d="M12 21C8 17 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-6 9-10 13Z" />
            </svg>
          </button>
        </div>
        <div className="spec">
          <div className="between">
            <small>
              {[p.brand, p.country, p.place].filter(Boolean).join(" · ")}
            </small>
            {member && (
              <span className={owned ? "chip verified" : "chip"}>
                {status(p.id)}
              </span>
            )}
          </div>
          <h2>{p.name}</h2>
          <p>
            {sale ? date(sale.date) + " 發售" : "型錄日期　" + date(p.date)}
            　·　{unit(p)}
          </p>
          {variantsList.length > 1 && (
            <div className="variants">
              {variantsList.map((v) => (
                <button
                  key={v.id}
                  aria-pressed={v.id === p.id}
                  onClick={() => choose(v.id)}
                >
                  <img alt="" src={pic(v)} />
                  <span>
                    {variantsList.some(
                      (w) => v.id !== w.id && label(v) === label(w),
                    )
                      ? v.name
                      : label(v)}
                    {member && (
                      <small
                        className={
                          records[v.id]?.status === 1 ? "verified" : ""
                        }
                      >
                        {status(v.id)}
                      </small>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
          {upcoming && notice}
          <details>
            <summary>
              商品資料<span>{p.barcode[0]}</span>
            </summary>
            <dl>
              {[
                ["系列", p.series],
                ["品牌", p.brand],
                ["原文名稱", p.original],
                ["英文名稱", p.title],
                ["型錄日期", date(p.date)],
                ["圖鑑編號", p.id],
              ].map(
                ([k, v]) =>
                  v && (
                    <React.Fragment key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </React.Fragment>
                  ),
              )}
              {p.barcode.map((code) => (
                <React.Fragment key={code}>
                  <dt>條碼</dt>
                  <dd>
                    {code} <Copy code={code} />
                  </dd>
                </React.Fragment>
              ))}
            </dl>
            <div className="keywords">
              {p.tags.map((t) => (
                <button key={t} onClick={() => search(t)}>
                  {t}
                </button>
              ))}
            </div>
            <a target="_blank" rel="noreferrer" href={p.source}>
              型錄來源 ↗
            </a>
          </details>
          {sale && !upcoming && (
            <details>
              <summary>發售資訊與公告</summary>
              {notice}
            </details>
          )}
          {member && (
            <details
              ref={list}
              open={open}
              onToggle={(e) => O(e.currentTarget.open)}
            >
              <summary>
                我的實物紀錄<span>{items.length} 隻</span>
              </summary>
              {items.map((v, i) => (
                <button className="entry" key={v.id} onClick={() => E(v)}>
                  #{i + 1}　{v.location || "未設定位置"}
                  <span>{v.condition || "編輯"}</span>
                </button>
              ))}
              {!items.length && <p>加入收藏後，可記錄位置、價格和保存狀態。</p>}
            </details>
          )}
          {children}
        </div>
      </div>
      <div className="actions">
        {(busy || message) && (
          <div role="status">{busy ? "處理中…" : message}</div>
        )}
        {member && (
          <button
            className="link"
            disabled={busy}
            onClick={() =>
              owned ? add() : act(p.id, "status", { status: missing ? 0 : 2 })
            }
          >
            {owned ? "新增一隻" : missing ? "取消標記" : "標記未擁有"}
          </button>
        )}
        <button
          className="wide cta"
          disabled={busy}
          onClick={() =>
            owned ? manage() : act(p.id, "status", { status: 1 })
          }
        >
          {owned ? "管理收藏" : member ? "＋ 加入收藏" : "登入並收藏"}
        </button>
      </div>
      {zoom && (
        <Modal kind="zoom" label="商品大圖" close={() => Z(false)}>
          <button aria-label="縮小圖片" onClick={() => Z(false)}>
            <img src={pic(p)} alt={p.name} />
          </button>
        </Modal>
      )}
      {edit && <Editor item={edit} product={p} close={() => E(null)} />}
    </>
  );
}
function Editor({
  item,
  product,
  close,
}: {
  item: Row;
  product: Product;
  close: () => void;
}) {
  const [busy, B] = state(false),
    [error, N] = state("");
  async function save(form?: FormData) {
    if (busy) return;
    B(true);
    try {
      const file = form?.get("image") as File | null;
      form?.delete("image");
      await account({
        op: form ? "edit" : "remove",
        productId: product.id,
        itemId: item.id,
        ...(form ? Object.fromEntries(form) : {}),
        ...(file?.size ? { photo: await upload(file) } : {}),
      });
      close();
    } catch {
      N("無法更新，請確認連線及欄位內容。");
      B(false);
    }
  }
  return (
    <Modal
      kind="editor"
      label="編輯實物"
      close={() => {
        if (!busy) close();
      }}
    >
      <h2>編輯實物</h2>
      <p>{product.name}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(new FormData(e.currentTarget));
        }}
      >
        <fieldset disabled={busy}>
          {Object.entries({
            location: "收納位置",
            acquired: "取得日期",
            condition: "保存狀態",
            tagCondition: "吊牌狀態",
            price: "購入價格",
            currency: "幣別",
            notes: "紀念故事",
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input name={k} defaultValue={item[k]} maxLength={500} />
            </label>
          ))}
          {!spark && (
            <>
              <label>
                實物照片
                <input
                  type="file"
                  name="image"
                  accept="image/jpeg,image/png,image/webp"
                />
              </label>
              {item.photo && <Photo path={item.photo} />}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="wide cta">{busy ? "處理中…" : "儲存"}</button>
          <button
            className="entry danger"
            type="button"
            onClick={() => {
              if (confirm("確定移除這一隻實物與其紀錄？")) save();
            }}
          >
            移除實物
          </button>
        </fieldset>
      </form>
    </Modal>
  );
}
function Photo({ path }: { path: string }) {
  const [url, set] = state("");
  useEffect(() => {
    let src = "";
    let active = true;
    viewPhoto(path)
      .then((u) => {
        src = u;
        if (active) set(u);
        else URL.revokeObjectURL(u);
      })
      .catch(() => set(""));
    return () => {
      active = false;
      URL.revokeObjectURL(src);
    };
  }, [path]);
  return url ? <img className="pic" src={url} /> : null;
}
