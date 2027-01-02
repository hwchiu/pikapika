import { useOwnership, CollectionBar } from "./Ownership";
import { doc, runTransaction, collection, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import {
  pins,
  pinSales,
  PinDetail,
  changePin,
  visitBranch,
  Shelf,
  type Pin,
} from "./books";
import { useCircle, FriendPage } from "./social";
import { uploadCover } from "./firebase";
import React, { useState as state, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  auth,
  account,
  manage,
  subscribe,
  listen,
  fileJSON,
  spark,
} from "./firebase";
import "./style.css";
import face from "./face.svg";
import { Brand, TabIcon } from "./brand";
import { Login, Profile } from "./member";
import { Modal, Detail, date, pic } from "./panels";
import "./panels.css";
import { pinImageFallback } from "./books";
import { Discover, matches, fold, type Filters } from "./Filters";
import "./catalog.css";
import "./books.css";
import { Journey } from "./Journey";
export type Product = {
  pin?: Pin;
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
export type Row = Record<string, any>;
const useData = create<{
  products: Product[];
  releases: Row[];
  records: Record<string, Row>;
  items: Row[];
}>(() => ({ products: [], releases: [], records: {}, items: [] }));
const pages = ["圖鑑", "發售情報", "願望清單", "我的收藏", "好友圈"];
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
  const {
    products: plush,
    releases: news,
    records: dolls,
    items: allItems,
  } = useData();
  const items = allItems.filter((i) => !i.archivedAt);
  const [badges, switchBook] = state(() => {
    try {
      return localStorage.getItem("pikadex.book") === "pins";
    } catch {
      return false;
    }
  });
  function selectBook(next: boolean) {
    switchBook(next);
    try {
      localStorage.setItem("pikadex.book", next ? "pins" : "plush");
    } catch {
      /* browsing without persistence */
    }
  }
  const [extra, update] = state<Record<string, Row[]>>({});
  const [shelf, display] = state(true);
  const products = badges ? pins : plush,
    releases: Row[] = badges ? pinSales : news;
  const visits = extra.visits || [],
    show = extra.showcases?.find((x) => x.id === "plush") || {};
  const records: Record<string, Row> = badges
    ? Object.fromEntries((extra.pinCollection || []).map((x) => [x.id, x]))
    : dolls;
  const [travel, travelTo] = state(
    ["#trial", "#journey"].includes(location.hash),
  );
  const leaveJourney = () => {
    travelTo(false);
    if (["#trial", "#journey"].includes(location.hash))
      history.replaceState(null, "", location.pathname + location.search);
  };
  const [user, U] = state<User | null>(null),
    [admin, A] = state(false),
    [page, G] = state(/^#(friends|invite=)/.test(location.hash) ? 4 : 0),
    [tab, T] = state(0),
    [query, Q] = state(""),
    [filters, F] = state<Filters>({}),
    [offset, O] = state(0),
    [modal, M] = state(""),
    [busy, B] = state(false),
    [message, N] = state(""),
    [refs, R] = state<string[][]>([]),
    [error, Err] = state("");
  useEffect(() => N(""), [modal]);
  const memories = useRef(
    new Map<
      string,
      {
        tab: number;
        query: string;
        filters: Filters;
        offset: number;
        shelf: boolean;
      }
    >(),
  );
  function remember() {
    memories.current.set(page + ":" + badges, {
      tab,
      query,
      filters,
      offset,
      shelf,
    });
  }
  function restore(p: number, b: boolean) {
    const old = memories.current.get(p + ":" + b);
    T(old?.tab ?? (b && p === 1 ? 2 : 0));
    Q(old?.query ?? "");
    F(old?.filters ?? {});
    O(old?.offset ?? 0);
    display(old?.shelf ?? true);
  }
  const selector = (
    <span
      role="group"
      aria-label="切換圖鑑"
      className={"bookSwitch" + (badges ? " isPin" : "")}
    >
      {["娃娃", "徽章"].map((t, i) => (
        <button
          key={t}
          aria-pressed={badges === !!i}
          onClick={() => {
            if (badges === !!i) return;
            remember();
            selectBook(!!i);
            restore(page, !!i);
          }}
        >
          {t}
        </button>
      ))}
    </span>
  );
  const returnTo = useRef("");
  const pending = useRef<null | (() => Promise<any>)>(null);
  const run = async (f: () => Promise<any>) => {
    if (busy) return;
    B(true);
    try {
      await f();
      N(modal === "admin" || admin || (badges && modal) ? "已完成" : "");
    } catch (e: any) {
      N(e.message);
    } finally {
      B(false);
    }
  };
  const personal = (f: () => Promise<any>) => {
    if (!auth.currentUser) {
      returnTo.current = modal;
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
      update({});
      if (!u) memories.current.clear();
      A(false);
      useData.setState({ records: {}, items: [] });
      if (!u) return;
      u.getIdTokenResult().then((r) => {
        if (auth.currentUser === u) A(r.claims.admin === true);
      });
      account({ op: "init" }).catch((e) => N(e.message));
      off = [
        ...["pinCollection", "showcases", "visits"].map((name) =>
          listen(
            "users/" + u.uid + "/" + name,
            (rows) => {
              if (auth.currentUser === u)
                update((old) => ({ ...old, [name]: rows }));
            },
            (e) => N(e.message),
          ),
        ),
        listen(
          "users/" + u.uid + "/collections",
          (v) =>
            auth.currentUser === u &&
            useData.setState({
              records: Object.fromEntries(v.map((r) => [r.id, r])),
            }),
          (e) => N(e.message),
        ),
        listen(
          "users/" + u.uid + "/items",
          (v) => auth.currentUser === u && useData.setState({ items: v }),
          (e) => N(e.message),
        ),
      ];
    });
    return () => {
      stop();
      off.forEach((f) => f());
    };
  }, []);
  const circle = useCircle(user?.uid, badges);
  const [inviteKey, K] = state(0);
  useEffect(() => {
    const change = () => {
      if (location.hash.startsWith("#invite=")) {
        leaveJourney();
        G(4);
        circle.back();
        M("");
        K((n) => n + 1);
      }
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  const other = !badges && !page && tab === 4;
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
            p.pin ? p.pin.note : "pikachu",
          ].join(" "),
        ),
      })),
    [products],
  );
  const reset = () => {
    Q("");
    F({});
    O(0);
  };
  const go = (p: number) => {
    leaveJourney();
    if (p !== 4 && /^#(friends|invite=)/.test(location.hash))
      history.replaceState(null, "", location.pathname + location.search);
    circle.back();
    remember();
    G(p);
    restore(p, badges);
    window.scrollTo(0, 0);
  };
  const words = fold(query.trim()).split(/\s+/);
  const sales = new Map(releases.map((r) => [r.productId, r])),
    today = new Date().toISOString().slice(0, 10);
  const base = index
    .filter(({ p, s }) => {
      const r = records[p.id],
        sale = sales.get(p.id);
      if (
        !page &&
        ![
          true,
          r?.status === 1,
          r?.status === 2,
          !r?.status,
          badges && p.tags.includes("明文限定"),
        ][tab]
      )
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
      return words.every((w) => s.includes(w));
    })
    .map((x) => x.p);
  const rows = base.filter((p) => matches(p, filters));
  const references = refs.filter((r) =>
    words.every((w) => fold(r[0] + " " + r[1]).includes(w)),
  );
  const supplemental = references.filter(
    (r) => !filters.source || r[0] === filters.source,
  );
  const locked = !user && (page > 1 || (!page && tab > 0 && tab < 4));
  const len = other ? supplemental.length : rows.length,
    limit = 36,
    last = Math.max(0, Math.ceil(len / limit) - 1),
    start = Math.min(offset, last) * limit;
  const current = products.find((p) => p.id === modal),
    owned = (id: string) => records[id]?.status === 1;
  const flow = useOwnership(
    user?.uid || "",
    records,
    allItems,
    busy,
    personal,
    (id) =>
      circle.model.people.some((p) =>
        Object.entries(p.orders || {}).some(
          ([k, v]) => k.slice(2) === id && [1, 2, 3].includes(Number(v)),
        ),
      ),
  );
  const act = (id: string, op: string, rest: Row = {}) => {
    if (["toggle", "increase", "restore"].includes(op)) {
      const product = products.find((p) => p.id === id);
      if (product) flow.toggle(product, op, rest.item);
      return;
    }
    return personal(async () => {
      if (op === "display") {
        const ref = doc(
          db,
          "users",
          auth.currentUser!.uid,
          "showcases",
          "plush",
        );
        return runTransaction(db, async (tx) => {
          const prev = (await tx.get(ref)).data();
          tx.set(ref, { cover: [], rank: [], ...prev, ...rest });
        });
      }
      if (op === "visit") return visitBranch(id, rest.visited);
      if (badges) return changePin(id, op, rest);
      return account({ op, productId: id, ...rest });
    });
  };
  const buttons = (p: Product) => (
    <>
      <button
        className={"heart " + (records[p.id]?.like ? "liked" : "")}
        aria-label="願望清單"
        aria-pressed={!!records[p.id]?.like}
        onClick={() => act(p.id, "wish", { like: !records[p.id]?.like })}
      >
        <svg
          width="23"
          height="23"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.9"
          fill={records[p.id]?.like ? "currentColor" : "none"}
        >
          <path d="M12 21S2 14 2 8.5C2 3 9 1 12 6c3-5 10-3 10 2.5C22 14 12 21 12 21Z" />
        </svg>
      </button>
      {records[p.id]?.quantity > 1 && (
        <span className="qtyMark">×{records[p.id].quantity}</span>
      )}
      <button
        aria-label={owned(p.id) ? "取消收藏" : "加入收藏"}
        disabled={busy}
        aria-pressed={owned(p.id)}
        className={"add " + (owned(p.id) ? "owned" : "")}
        onClick={() => act(p.id, "toggle")}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={owned(p.id) ? 3.5 : 2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={owned(p.id) ? "M4 12l5 5L20 6" : "M5 12h14M12 5v14"} />
        </svg>
      </button>
    </>
  );
  const backup = async () => {
    if (!user) return;
    let events;
    try {
      events = (
        await getDocs(collection(db, "users", user.uid, "collectionEvents"))
      ).docs.map((s) => ({ id: s.id, ...s.data() }));
    } catch {
      N("無法匯出收藏歷史，請檢查連線");
      return;
    }
    if (auth.currentUser !== user) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify({
            pikadex: 3,
            state: dolls,
            items,
            archivedItems: allItems.filter((i) => i.archivedAt),
            events,
            books: extra,
          }),
        ],
        {
          type: "application/json",
        },
      ),
    );
    a.download = "PIKADEX.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  function close() {
    M(modal === "login" ? returnTo.current : "");
    returnTo.current = "";
    pending.current = null;
  }
  return (
    <>
      <header className={travel ? "travelHeader" : ""}>
        <div className="bar">
          {travel && (
            <button
              className="tripIcon"
              aria-label="返回"
              onClick={leaveJourney}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 12H4m8-8-8 8 8 8" />
              </svg>
            </button>
          )}
          <button className="logo" onClick={() => go(0)}>
            <Brand />
          </button>
          {!travel && (
            <>
              <nav aria-label="主要選單">
                {[0, 1, 4, 2, 3].map((i) => (
                  <button
                    key={i}
                    aria-current={page === i ? "page" : undefined}
                    className={page === i ? "active" : ""}
                    onClick={() => go(i)}
                  >
                    <TabIcon index={i} />
                    {pages[i]}
                    {i === 4 && circle.count > 0 && (
                      <b className="friend-dot">{circle.count}</b>
                    )}
                  </button>
                ))}
              </nav>
              <button
                className="tripIcon"
                aria-label="我的旅程"
                onClick={() => {
                  travelTo(true);
                  window.scrollTo(0, 0);
                }}
              >
                <img width="38" src="/trip/bag.webp" alt="" />
              </button>
              <button
                className="pill"
                onClick={() => M(user ? "profile" : "login")}
              >
                {user ? "我的帳號" : "登入"}
              </button>
            </>
          )}
        </div>
      </header>
      <Journey
        key={user?.uid || "guest"}
        active={travel}
        uid={user?.uid}
        products={plush}
        records={dolls}
        launch={() => {
          M("");
          travelTo(true);
        }}
        collect={() => {
          go(0);
          selectBook(false);
          restore(0, false);
          if (!user) M("login");
        }}
      />
      <main hidden={travel} onErrorCapture={pinImageFallback}>
        {page === 4 && <div className="circleBook">分享分冊 {selector}</div>}
        {page === 4 ? (
          user ? (
            <FriendPage
              key={user.uid + inviteKey + String(badges)}
              personalRecords={records}
              social={circle}
              products={products}
              choose={M}
            />
          ) : (
            <section className="pc">
              <h1>好友圈</h1>
              <p>與親友分享願望清單和圖鑑。登入後即可確認邀請。</p>
              <button className="yes" onClick={() => M("login")}>
                登入或註冊
              </button>
            </section>
          )
        ) : (
          <>
            {page === 3 && !locked && (
              <>
                <div className="circleBook">
                  {selector}
                  <button className="pill" onClick={() => display(!shelf)}>
                    {shelf ? "全部收藏" : "返回收藏館"}
                  </button>
                </div>
                {shelf && (
                  <Shelf
                    key={user!.uid + String(badges)}
                    {...{
                      products,
                      records,
                      visits,
                      show,
                      items,
                      open: M,
                      act,
                      badges,
                      busy,
                      buttons,
                    }}
                  />
                )}
              </>
            )}
            {(page !== 3 || locked || !shelf) && (
              <>
                <section className="hero">
                  <img className="face" src={face} />
                  <h1 className="bookTitle">
                    {page ? pages[page] : "我的圖鑑"}
                    {(page !== 3 || locked) && selector}
                  </h1>
                  <div id="stat">
                    {(!badges && error) ||
                      (!products.length
                        ? "載入圖鑑中…"
                        : "共 " +
                          products.length.toLocaleString() +
                          " 筆　/　已收藏 " +
                          Object.values(records).filter((r) => r.status === 1)
                            .length +
                          " 款")}
                  </div>
                  <label className="search">
                    <svg
                      width="21"
                      height="21"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle cx="10" cy="10" r="7" />
                      <path d="m15 15 6 6" />
                    </svg>
                    <input
                      type="search"
                      aria-label="搜尋圖鑑"
                      placeholder={
                        badges
                          ? "搜尋分店、地區或年份"
                          : "搜尋名稱、地區、造型或條碼"
                      }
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
                      ? [
                          "全部",
                          "已收藏",
                          "未擁有",
                          "待盤點",
                          badges ? "明文限定" : "補充型錄",
                        ]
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
                </div>
                {!locked && (
                  <Discover
                    key={page + "-" + tab + String(badges)}
                    data={{
                      products,
                      base,
                      references,
                      sources: refs.map((r) => r[0]),
                    }}
                    other={other}
                    filters={filters}
                    total={len}
                    apply={(f) => {
                      F(f);
                      O(0);
                    }}
                    reset={reset}
                  />
                )}
                <div id="grid">
                  {locked ? (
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
                      <article
                        key={p.id}
                        className={owned(p.id) ? "card collected" : "card"}
                      >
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
                        {p.pin && <span className="badge">徽章</span>}
                        {p.size === "吊飾" && (
                          <span className="badge">吊飾</span>
                        )}
                        {buttons(p)}
                      </article>
                    ))
                  )}
                  {!locked && !len && (
                    <div className="empty">目前沒有符合條件的資料</div>
                  )}
                </div>
                {!locked && last > 0 && (
                  <div className="pager">
                    {[-1, 0, 1].map((n) =>
                      n ? (
                        <button
                          key={n}
                          className="pill"
                          disabled={
                            start / limit + n < 0 || start / limit + n > last
                          }
                          onClick={() => {
                            O(start / limit + n);
                            document
                              .querySelector("#discover")
                              ?.scrollIntoView();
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
              </>
            )}{" "}
          </>
        )}
        <footer>
          PIKADEX 025 · 非官方收藏圖鑑 ·{" "}
          <a href="https://pikalibrary.com/">PikaLibrary</a>
        </footer>
      </main>
      {modal && (
        <Modal
          key={modal}
          kind={current ? "product" : modal}
          label={
            current?.name ||
            { login: "會員登入", profile: "我的帳號", admin: "管理後台" }[
              modal
            ] ||
            "PIKADEX"
          }
          close={close}
        >
          {modal === "login" && (
            <Login
              close={close}
              resume={!!pending.current}
              done={() => {
                const f = pending.current;
                close();
                if (f) run(f);
              }}
            />
          )}
          {modal === "profile" && user && (
            <Profile
              user={user}
              records={records}
              total={
                badges
                  ? Object.values(records).reduce(
                      (sum, row) => sum + row.quantity,
                      0,
                    )
                  : items.length
              }
              ids={new Set(plush.map((p) => p.id))}
              jump={(i) => {
                close();
                go(i);
              }}
              backup={backup}
              leave={() => {
                close();
                go(0);
              }}
              admin={admin && !spark ? () => M("admin") : undefined}
            />
          )}
          {modal === "admin" && admin && <Admin run={run} />}
          {current?.pin && (
            <>
              <div className="pinScroll">
                <PinDetail
                  p={current}
                  r={records[current.id] || {}}
                  act={act}
                  visited={visits.some((x) => x.id === current.family)}
                  busy={busy}
                  message={message}
                />
                {circle.following.map((p) => (
                  <p className="pc" key={p.uid}>
                    {p.name}　{circle.status(p, current.id)}
                  </p>
                ))}
              </div>
            </>
          )}
          {current && !current.pin && (
            <Detail
              p={current}
              all={products}
              sale={sales.get(current.id)}
              records={records}
              items={items.filter((v) => v.productId === current.id)}
              archived={allItems.filter(
                (v) => v.productId === current.id && v.archivedAt,
              )}
              member={!!user}
              choose={M}
              search={(t) => {
                go(0);
                F({});
                O(0);
                T(0);
                Q(t);
                close();
              }}
              act={act}
              busy={busy}
              message={message}
            >
              {circle.following.length > 0 && (
                <section className="pc">
                  <h2>好友圈</h2>
                  {circle.following.map((p) => (
                    <p key={p.uid}>
                      <strong>{p.name}</strong>　{circle.status(p, current.id)}
                    </p>
                  ))}
                </section>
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
            </Detail>
          )}
          {current && (
            <CollectionBar
              p={current}
              row={records[current.id] || {}}
              member={!!user}
              act={act}
              busy={busy}
            />
          )}
          {flow.bar}
          {!current && message && <p role="status">{message}</p>}
        </Modal>
      )}
      {flow.modal}
      {!modal && flow.bar}
      {!modal && !flow.bar && (busy || message) && (
        <div id="toast" role="status">
          {busy ? "處理中…" : message}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
