import { uploadCover } from "./firebase";
import React, { useState as state, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import {
  onAuthStateChanged,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  User,
} from "firebase/auth";
import {
  auth,
  account,
  manage,
  subscribe,
  listen,
  pathURL,
  upload,
  viewPhoto,
  fileJSON,
  spark,
} from "./firebase";
import "./style.css";
import face from "./face.svg";
import ball from "./ball.svg";
type Product = {
  id: string;
  name: string;
  title: string;
  original: string;
  brand: string;
  country: string;
  place: string;
  region: string;
  tags: string[];
  barcode: string[];
  year: number;
  size: string;
  date: string;
  image: string;
  family: string;
  source: string;
  series: string;
};
type Row = Record<string, any>;
const useData = create<{
  products: Product[];
  releases: Row[];
  records: Record<string, Row>;
  items: Row[];
}>(() => ({ products: [], releases: [], records: {}, items: [] }));
const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("臺", "台")
    .replaceAll("皮卡丘", "pikachu")
    .replaceAll("ピカチュウ", "pikachu");
const pages = ["圖鑑", "發售情報", "願望清單", "我的收藏"];
const date = (s: string) =>
  s.includes("T")
    ? new Date(s).toLocaleString("zh-TW", { timeZoneName: "short" })
    : s === "TBA"
      ? "待確認"
      : s;
const pic = (p: Product) => (p.image ? pathURL(p.image) : ball);
function Modal({
  children,
  close,
}: {
  children: React.ReactNode;
  close: () => void;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    el.current?.showModal();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={close}
      onClick={(e) => {
        if (
          e.target === el.current &&
          e.clientY < el.current!.getBoundingClientRect().top
        )
          close();
      }}
    >
      <button className="close" aria-label="關閉" onClick={close}>
        ✕
      </button>
      {children}
    </dialog>
  );
}
function Login({ done }: { done: () => void }) {
  const [signup, set] = state(false),
    [email, E] = state(""),
    [pw, P] = state(""),
    [info, I] = state("");
  const submit = async (op: string) => {
    try {
      if (op === "reset") {
        await sendPasswordResetEmail(auth, email);
        return I("已寄送重設密碼信件");
      }
      if (op === "google")
        await signInWithPopup(auth, new GoogleAuthProvider());
      else if (signup) {
        const r = await createUserWithEmailAndPassword(auth, email, pw);
        await sendEmailVerification(r.user).catch(() => {});
      } else await signInWithEmailAndPassword(auth, email, pw);
      done();
    } catch (e: any) {
      I("操作失敗，請檢查帳號與密碼。 " + e.code);
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit("email");
      }}
    >
      <h2>{signup ? "建立收藏家帳號" : "登入 PIKADEX"}</h2>
      <button type="button" className="pill" onClick={() => submit("google")}>
        使用 Google 登入
      </button>
      <input
        type="email"
        placeholder="電子信箱"
        required
        value={email}
        onChange={(e) => E(e.target.value)}
      />
      <input
        type="password"
        placeholder="密碼，至少 6 碼"
        minLength={6}
        required
        value={pw}
        onChange={(e) => P(e.target.value)}
      />
      <button className="cta">{signup ? "註冊" : "登入"}</button>
      <button className="txt" type="button" onClick={() => set(!signup)}>
        {signup ? "已有帳號" : "註冊帳號"}
      </button>
      <button type="button" className="txt" onClick={() => submit("reset")}>
        忘記密碼
      </button>
      <p>{info}</p>
    </form>
  );
}
function Admin({ run }: { run: (f: () => Promise<any>) => void }) {
  const [rows, R] = state<Row[]>([]),
    [runs, H] = state<Row[]>([]),
    [sources, S] = state<Row[]>([]);
  useEffect(() => {
    const a = ["candidates", "discoveryRuns", "sources"].map((x, i) =>
      listen(x, [R, H, S][i], console.error),
    );
    return () => a.forEach((f) => f());
  }, []);
  const exec = (op: string, d: Row = {}) => run(() => manage({ op, ...d }));
  return (
    <>
      <h2>圖鑑管理</h2>
      <button
        className="txt"
        onClick={() => {
          const id = prompt("重新上架商品 ID");
          if (id) exec("restore", { id });
        }}
      >
        恢復已下架商品
      </button>
      <button className="cta" onClick={() => exec("scan")}>
        探索新品
      </button>{" "}
      <button className="pill" onClick={() => exec("publish")}>
        重建索引
      </button>
      {sources.map((s) => (
        <p key={s.id}>
          {s.id}{" "}
          <button
            className="txt"
            onClick={() => exec("source", { id: s.id, enabled: !s.enabled })}
          >
            {s.enabled ? "停用" : "啟用"}
          </button>
          <button
            className="txt"
            onClick={() => exec("scan", { source: s.id })}
          >
            執行
          </button>
        </p>
      ))}
      <details>
        <summary>最近執行紀錄</summary>
        {runs
          .sort((a, b) => b.startedAt - a.startedAt)
          .slice(0, 10)
          .map((s) => (
            <p key={s.id}>
              {date(new Date(s.startedAt).toISOString())} · {s.status}
              <br />
              {JSON.stringify(s.stats)}
            </p>
          ))}
      </details>
      <h3>待審核</h3>
      {rows
        .filter((c) => c.status === "pending")
        .map((c) => (
          <section key={c.id}>
            <a href={c.url} target="_blank" rel="noreferrer">
              {c.name} ↗
            </a>
            <div>
              {["approve", "merge", "reject"].map((op, i) => (
                <button
                  key={op}
                  className="txt"
                  onClick={() => {
                    const v =
                      i === 2
                        ? confirm("確定退回？")
                        : prompt(
                            i ? "目標商品 ID" : "確認商品名稱",
                            i ? "" : c.name,
                          );
                    if (v)
                      exec(op, {
                        id: c.id,
                        ...(i === 0
                          ? { name: v }
                          : i === 1
                            ? { target: v }
                            : {}),
                      });
                  }}
                >
                  {["發布", "連結既有款", "退回"][i]}
                </button>
              ))}
            </div>
          </section>
        ))}
    </>
  );
}
function App() {
  const { products, releases, records, items } = useData();
  const [user, U] = state<User | null>(null),
    [admin, A] = state(false),
    [page, G] = state(0),
    [tab, T] = state(0),
    [query, Q] = state(""),
    [filters, F] = state<string[]>([]),
    [offset, O] = state(0),
    [modal, M] = state(""),
    [busy, B] = state(false),
    [message, N] = state(""),
    [refs, R] = state<string[][]>([]),
    [error, Err] = state("");
  const pending = useRef<null | (() => Promise<any>)>(null);
  const run = async (f: () => Promise<any>) => {
    if (busy) return;
    B(true);
    try {
      await f();
      N("已完成");
    } catch (e: any) {
      N(e.message);
    } finally {
      B(false);
    }
  };
  const personal = (f: () => Promise<any>) => {
    if (!auth.currentUser) {
      pending.current = f;
      M("login");
    } else run(f);
  };
  useEffect(() => {
    if (message) {
      const n = setTimeout(() => N(""), 4600);
      return () => clearTimeout(n);
    }
  }, [message]);
  useEffect(
    () =>
      subscribe(
        (d) => {
          Err("");
          useData.setState(d);
        },
        (e) => Err(e.message),
      ),
    [],
  );
  useEffect(() => {
    let off: (() => void)[] = [];
    const stop = onAuthStateChanged(auth, (u) => {
      off.forEach((f) => f());
      off = [];
      U(u);
      A(false);
      useData.setState({ records: {}, items: [] });
      if (!u) return;
      u.getIdTokenResult().then((r) => {
        if (auth.currentUser === u) A(r.claims.admin === true);
      });
      account({ op: "init" }).catch((e) => N(e.message));
      off = [
        listen(
          "users/" + u.uid + "/collections",
          (v) =>
            useData.setState({
              records: Object.fromEntries(v.map((r) => [r.id, r])),
            }),
          (e) => N(e.message),
        ),
        listen(
          "users/" + u.uid + "/items",
          (v) => useData.setState({ items: v }),
          (e) => N(e.message),
        ),
      ];
    });
    return () => {
      stop();
      off.forEach((f) => f());
    };
  }, []);
  const other = !page && tab === 4;
  useEffect(() => {
    if (other && !refs.length)
      fileJSON("catalog/references.json")
        .then(R)
        .catch((e) => N(e.message));
  }, [other]);
  const index = useMemo(
    () =>
      products.map((p) => ({
        p,
        s: fold(
          [
            p.id,
            p.name,
            p.original,
            p.title,
            p.year,
            p.date,
            p.place,
            p.region,
            p.country,
            p.brand,
            p.size,
            p.series,
            ...p.tags,
            ...p.barcode,
            "pikachu",
          ].join(" "),
        ),
      })),
    [products],
  );
  const all = useMemo(
    () =>
      ["tags", "year", "country", "brand", "size"].map((k) =>
        Array.from(
          new Set(products.flatMap((p: Row) => p[k] || []).map(String)),
        ).sort((a, b) => b.localeCompare(a)),
      ),
    [products],
  );
  const reset = () => {
    Q("");
    F([]);
    O(0);
  };
  const go = (p: number) => {
    G(p);
    T(0);
    reset();
    window.scrollTo(0, 0);
  };
  const words = fold(query.trim()).split(/\s+/),
    options = other ? [Array.from(new Set(refs.map((r) => r[0])))] : all;
  const sales = new Map(releases.map((r) => [r.productId, r])),
    today = new Date().toISOString().slice(0, 10);
  const rows = index
    .filter(({ p, s }) => {
      const r = records[p.id],
        sale = sales.get(p.id);
      if (!page && ![true, r?.status === 1, r?.status === 2, !r?.status][tab])
        return false;
      if (
        page === 1 &&
        !(tab === 0
          ? sale && sale.date >= today
          : tab === 1
            ? !sale && (p.date === "TBA" || p.date > today)
            : (sale?.date || p.date) < today)
      )
        return false;
      if ((page === 2 && !r?.like) || (page === 3 && r?.status !== 1))
        return false;
      return (
        words.every((w) => s.includes(w)) &&
        filters.every(
          (v, i) =>
            !v ||
            (i === 0
              ? p.tags.includes(v)
              : String([null, p.year, p.country, p.brand, p.size][i]) === v),
        )
      );
    })
    .map((x) => x.p);
  const supplemental = refs.filter(
    (r) =>
      (!filters[0] || r[0] === filters[0]) &&
      words.every((w) => fold(r[0] + r[1]).includes(w)),
  );
  const len = other ? supplemental.length : rows.length,
    limit = 36,
    last = Math.max(0, Math.ceil(len / limit) - 1),
    start = Math.min(offset, last) * limit;
  const current = products.find((p) => p.id === modal),
    owned = (id: string) => records[id]?.status === 1;
  const act = (id: string, op: string, rest: Row = {}) =>
    personal(() => account({ op, productId: id, ...rest }));
  const buttons = (p: Product, detail = false) => (
    <>
      <button
        className={"heart " + (records[p.id]?.like ? "liked" : "")}
        aria-label="願望清單"
        aria-pressed={!!records[p.id]?.like}
        onClick={() => act(p.id, "wish", { like: !records[p.id]?.like })}
      >
        {records[p.id]?.like ? "♥" : "♡"}
      </button>
      <button
        aria-label="收藏"
        aria-pressed={owned(p.id)}
        className={detail ? "cta" : "add " + (owned(p.id) ? "owned" : "")}
        onClick={() => act(p.id, "status", { status: owned(p.id) ? 0 : 1 })}
      >
        {owned(p.id)
          ? "✓" + (detail ? " 已收藏" : "")
          : "＋" + (detail ? " 加入收藏" : "")}
      </button>
    </>
  );
  const backup = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify({ pikadex: 3, state: records, items })], {
        type: "application/json",
      }),
    );
    a.download = "PIKADEX.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const restore = async (file: File) => {
    const f = JSON.parse(await file.text());
    if (![2, 3].includes(f.pikadex) || !f.state)
      throw Error("請選擇 PIKADEX 備份");
    const ids = new Set(products.map((x) => x.id)),
      entries = Object.entries(f.state);
    const batch = entries
      .filter(([k]) => ids.has(k))
      .map(([productId, a]: any) => ({
        productId,
        status: a.status || 0,
        like: !!a.like,
      }));
    if (
      !confirm(
        "合併 " +
          batch.length +
          " 筆收藏狀態和願望，保留目前已設定的狀態。略過 " +
          (entries.length - batch.length) +
          " 筆未知款。",
      )
    )
      return;
    for (let i = 0; i < batch.length; i += 20)
      await account({ op: "importBatch", records: batch.slice(i, i + 20) });
  };
  return (
    <>
      <header>
        <div className="bar">
          <button className="logo" onClick={() => go(0)}>
            <img width="33" src={ball} />
            PIKADEX <small>025</small>
          </button>
          <nav>
            {pages.map((v, i) => (
              <button
                key={v}
                className={page === i ? "active" : ""}
                onClick={() => go(i)}
              >
                {v}
              </button>
            ))}
          </nav>
          <button
            className="pill"
            onClick={() => M(user ? "profile" : "login")}
          >
            {user ? "我的帳號" : "登入"}
          </button>
        </div>
      </header>
      <main>
        <section className="hero">
          <img className="face" src={face} />
          <h1>{page ? pages[page] : "皮卡丘圖鑑"}</h1>
          <div id="stat">
            {error ||
              (!products.length
                ? "載入圖鑑中…"
                : "共 " +
                  products.length.toLocaleString() +
                  " 筆　/　已收藏 " +
                  Object.values(records).filter((r) => r.status === 1).length +
                  " 款")}
          </div>
          <label className="search">
            ⌕
            <input
              type="search"
              placeholder="搜尋名稱、地區、造型或條碼"
              value={query}
              onChange={(e) => {
                Q(e.target.value);
                O(0);
              }}
            />
          </label>
        </section>
        <div className="tools">
          <div className="tabs">
            {(page === 0
              ? ["全部", "已收藏", "未擁有", "待盤點", "補充型錄"]
              : page === 1
                ? ["近期公告", "待核實", "歷史紀錄"]
                : []
            ).map((t, i) => (
              <button
                key={t}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  if (other || i === 4) reset();
                  T(i);
                  O(0);
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="count">{len} 筆結果</span>
        </div>
        <div className="pick">
          {options.map((list, i) => (
            <select
              key={i}
              aria-label={["主題", "年份", "地區", "品牌", "類型"][i]}
              value={filters[i] || ""}
              onChange={(e) => {
                const a = filters.slice();
                a[i] = e.target.value;
                F(a);
                O(0);
              }}
            >
              <option value="">
                {other
                  ? "全部來源"
                  : [
                      "全部主題",
                      "型錄年份",
                      "全部地區",
                      "全部品牌",
                      "全部類型",
                    ][i]}
              </option>
              {list.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          ))}
          <button onClick={reset}>清除條件</button>
        </div>
        <div id="grid">
          {!user && (page > 1 || (!page && tab > 0 && tab < 4)) ? (
            <div className="empty">
              <button className="cta" onClick={() => M("login")}>
                登入後查看個人收藏
              </button>
            </div>
          ) : other ? (
            supplemental.slice(start, start + limit).map((r) => (
              <a
                className="ref"
                key={r[3]}
                href={r[2]}
                target="_blank"
                rel="noreferrer"
              >
                {r[0]} · {r[1]} ↗
              </a>
            ))
          ) : (
            rows.slice(start, start + limit).map((p) => (
              <article key={p.id} className="card">
                <button className="open" onClick={() => M(p.id)}>
                  <img
                    className="pic"
                    loading="lazy"
                    src={pic(p)}
                    alt={p.name}
                  />
                  <span className="sub">
                    {page === 1
                      ? date(sales.get(p.id)?.date || p.date)
                      : p.year}{" "}
                    · {p.country} · {p.brand}
                  </span>
                  <span className="name">{p.name}</span>
                  <span className="labels">
                    {p.tags.slice(0, 2).map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </span>
                </button>
                {p.size === "吊飾" && <span className="badge">吊飾</span>}
                {buttons(p)}
              </article>
            ))
          )}
          {!len && <div className="empty">目前沒有符合條件的資料</div>}
        </div>
        {last > 0 && (
          <div className="pager">
            {[-1, 0, 1].map((n) =>
              n ? (
                <button
                  key={n}
                  className="pill"
                  disabled={start / limit + n < 0 || start / limit + n > last}
                  onClick={() => {
                    O(start / limit + n);
                    document.querySelector(".tools")?.scrollIntoView();
                  }}
                >
                  {n < 0 ? "上一頁" : "下一頁"}
                </button>
              ) : (
                <span key={n}>
                  {start / limit + 1} / {last + 1}
                </span>
              ),
            )}
          </div>
        )}
        <footer>
          PIKADEX 025 · 非官方收藏圖鑑 ·{" "}
          <a href="https://pikalibrary.com/">PikaLibrary</a>
        </footer>
      </main>
      {modal && (
        <Modal
          key={modal}
          close={() => {
            M("");
            pending.current = null;
          }}
        >
          {modal === "login" && (
            <Login
              done={() => {
                M("");
                const f = pending.current;
                pending.current = null;
                if (f) run(f);
              }}
            />
          )}
          {modal === "profile" && user && (
            <>
              <h2>我的帳號</h2>
              <p>{user.email}</p>
              {!user.emailVerified && (
                <button
                  className="txt"
                  onClick={() => run(() => sendEmailVerification(user))}
                >
                  重寄驗證信
                </button>
              )}
              <p>
                {items.length} 隻實物 ·{" "}
                {Object.values(records).filter((r) => r.like).length} 個願望
              </p>
              <button className="pill" onClick={backup}>
                匯出收藏與實物資料
              </button>
              <p>匯入舊版收藏狀態及願望清單</p>
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) run(() => restore(file));
                }}
              />
              {admin && !spark && (
                <button className="txt" onClick={() => M("admin")}>
                  管理後台
                </button>
              )}
              <button
                className="txt"
                onClick={async () => {
                  await signOut(auth);
                  M("");
                  go(0);
                }}
              >
                登出
              </button>
              <button
                className="txt"
                onClick={() => {
                  if (confirm("永久刪除帳號、私人照片和收藏？"))
                    run(async () => {
                      await account({ op: "delete" });
                      await signOut(auth);
                      M("");
                      go(0);
                    });
                }}
              >
                刪除帳號
              </button>
            </>
          )}
          {modal === "admin" && admin && <Admin run={run} />}
          {current && (
            <>
              <img className="pic" src={pic(current)} alt={current.name} />
              <span className="sub">
                {current.brand} · {current.country} · {current.id}
              </span>
              <h2>{current.name}</h2>
              <p>{current.original || current.title}</p>
              {current.tags.map((t) => (
                <button
                  key={t}
                  className="tag"
                  onClick={() => {
                    go(0);
                    Q(t);
                    M("");
                  }}
                >
                  {t}
                </button>
              ))}
              <p>
                型錄日期 {date(current.date)} · {current.size}
                <br />
                {current.barcode.join(" / ")}
              </p>
              {products
                .filter(
                  (p) => p.family === current.family && p.id !== current.id,
                )
                .map((p) => (
                  <button
                    key={p.id}
                    className="sibling"
                    onClick={() => M(p.id)}
                  >
                    <img src={pic(p)} />
                    {p.size}
                    {owned(p.id) ? " ✓" : ""}
                  </button>
                ))}
              {releases
                .filter((r) => r.productId === current.id)
                .map((r) => (
                  <p key={r.date}>
                    {date(r.date)} · {r.method}
                    <br />
                    <a target="_blank" rel="noreferrer" href={r.url}>
                      發售公告 ↗
                    </a>
                  </p>
                ))}
              <p>
                <a href={current.source} target="_blank" rel="noreferrer">
                  型錄來源 ↗
                </a>
              </p>
              {user && (
                <>
                  <b>實物紀錄 · {records[current.id]?.quantity || 0} 隻</b>
                  {items
                    .filter((v) => v.productId === current.id)
                    .map((v) => (
                      <details key={v.id}>
                        <summary>
                          {v.location || "尚未設定位置"} ·{" "}
                          {v.notes || "編輯紀錄"}
                        </summary>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const form = new FormData(e.currentTarget);
                            const file = form.get("image") as File | null;
                            form.delete("image");
                            run(async () =>
                              account({
                                op: "edit",
                                productId: current.id,
                                itemId: v.id,
                                ...Object.fromEntries(form),
                                ...(file?.size
                                  ? { photo: await upload(file) }
                                  : {}),
                              }),
                            );
                          }}
                        >
                          {Object.entries({
                            location: "收納位置",
                            acquired: "取得日期",
                            condition: "保存狀態",
                            tagCondition: "吊牌狀態",
                            price: "購入價格",
                            currency: "幣別",
                            notes: "紀念故事",
                          }).map(([k, label]) => (
                            <input
                              key={k}
                              name={k}
                              aria-label={label}
                              placeholder={label}
                              defaultValue={v[k]}
                              maxLength={500}
                            />
                          ))}
                          {spark ? (
                            <small>純免費版暫不支援上傳實物照片</small>
                          ) : (
                            <input
                              type="file"
                              name="image"
                              accept="image/jpeg,image/png,image/webp"
                            />
                          )}
                          {!spark && v.photo && <Photo path={v.photo} />}
                          <button className="pill">儲存</button>
                          <button
                            type="button"
                            className="txt"
                            onClick={() => {
                              if (confirm("移除這一隻實物紀錄？"))
                                act(current.id, "remove", { itemId: v.id });
                            }}
                          >
                            移除實物
                          </button>
                        </form>
                      </details>
                    ))}
                  <button
                    className="txt"
                    onClick={() =>
                      act(current.id, "add", { itemId: crypto.randomUUID() })
                    }
                  >
                    ＋ 新增一隻實物
                  </button>
                </>
              )}
              {admin && !spark && (
                <details>
                  <summary>管理商品及發售</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const cover = f.get("cover") as File;
                      run(async () =>
                        manage({
                          op: "edit",
                          ...(cover?.size
                            ? { image: await uploadCover(cover) }
                            : {}),
                          id: current.id,
                          name: f.get("name"),
                          published: f.has("visible"),
                        }),
                      );
                    }}
                  >
                    <input name="name" defaultValue={current.name} />
                    <label>
                      更新公開商品圖（限可公開使用的圖片）
                      <input
                        name="cover"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                      />
                    </label>
                    <label>
                      <input
                        style={{ width: "auto" }}
                        type="checkbox"
                        name="visible"
                        defaultChecked
                      />
                      公開
                    </label>{" "}
                    <button>儲存</button>
                  </form>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      run(() =>
                        manage({
                          op: "release",
                          id: current.id,
                          ...Object.fromEntries(f),
                        }),
                      );
                    }}
                  >
                    <input
                      required
                      placeholder="日期或含時區的 ISO 時間"
                      name="date"
                    />
                    <input
                      required
                      name="method"
                      placeholder="通路、預購條件與方式"
                    />
                    <input
                      required
                      type="url"
                      name="url"
                      placeholder="https://官方公告"
                    />
                    <button className="txt">更新發售</button>
                  </form>
                </details>
              )}
              <div className="row controls">
                {buttons(current, true)}
                <button
                  className="pill"
                  onClick={() =>
                    act(current.id, "status", {
                      status: records[current.id]?.status === 2 ? 0 : 2,
                    })
                  }
                >
                  {records[current.id]?.status === 2
                    ? "✓ 未擁有"
                    : "確認未擁有"}
                </button>
              </div>
            </>
          )}
          {message && <p role="status">{message}</p>}
        </Modal>
      )}
      {!modal && (busy || message) && (
        <div id="toast" role="status">
          {busy ? "處理中…" : message}
        </div>
      )}
    </>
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
createRoot(document.getElementById("root")!).render(<App />);
