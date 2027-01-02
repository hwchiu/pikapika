import { useEffect, useRef, useState } from "react";
import { Circle, type Model, type Person } from "./Circle";
import pair from "./pair.svg";
import "./hub.css";
type Item = {
  pin?: unknown;
  id: string;
  name: string;
  title: string;
  tags: string[];
  barcode: string[];
  country: string;
  size: string;
  brand: string;
};
export type Deal = {
  uid: string;
  pid: string;
  step: number;
  incoming?: boolean;
};
type Props = {
  initial?: number;
  preview?: Record<string, any>;
  m: Model;
  items: Item[];
  photo: (x: any) => string;
  open: (id: string) => void;
  values: (p: Person, n: number) => Record<string, number | true> | undefined;
  owner: string;
  deals: Deal[];
  update: (d: Deal, next: number) => Promise<void>;
  reset?: () => void;
};
const portraits = [
  "95a42b5d",
  "d20f4306",
  "267190d4",
  "3e7db863",
  "009dc911",
  "ee2d5b12",
  "81145940",
  "988b5c35",
  "c0809f7a",
  "fd7c84e6",
];
const stages = [
  "詢問代購",
  "等待回覆",
  "等待購買",
  "已買到",
  "已收貨",
  "已婉拒",
  "已取消",
];
const scope = ["尚未分享", "願望清單", "圖鑑狀態", "願望與圖鑑"];
const matches = (x: string, q: string) =>
  x
    .normalize("NFKC")
    .toLowerCase()
    .includes(q.trim().normalize("NFKC").toLowerCase());
const toggle = (a: string[], x: string) =>
  a.includes(x) ? a.filter((k) => k !== x) : a.concat(x);
const search = (q: string, set: (v: string) => void, hint: string) => (
  <label className="finder">
    <svg
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="8" cy="8" r="6" />
      <path d="M13 13l5 5" />
    </svg>
    <input
      type="search"
      placeholder={hint}
      aria-label={hint}
      value={q}
      onChange={(e) => set(e.target.value)}
    />
  </label>
);
type Pref = {
  pin: string[];
  recent: string[];
  groups: { name: string; ids: string[] }[];
};
function load(k: string): Pref {
  try {
    const v = JSON.parse(localStorage.getItem(k) || "null");
    if (v) return v;
  } catch {}
  return { pin: [], recent: [], groups: [] };
}
export function Hub({
  initial = 0,
  preview,
  m,
  items,
  photo,
  open,
  values,
  owner,
  deals,
  update,
  reset,
}: Props) {
  const key = "pikadex.shortcuts." + owner;
  const [prefs, F] = useState(() => load(key)),
    [tab, T] = useState(initial),
    [q, Q] = useState(""),
    [query, Y] = useState(""),
    [ids, I] = useState<string[]>([]),
    [draft, D] = useState<string[]>([]),
    [mode, M] = useState(location.hash.match(/^#(add|invite=)/) ? "add" : ""),
    [uid, U] = useState(""),
    [pid, P] = useState(""),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [sort, S] = useState("popular"),
    [limit, L] = useState(24),
    [edit, G] = useState(-1),
    [label, A] = useState(""),
    [incoming, H] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const people = m.people.filter((p) => p.kind === "friend"),
    pending = m.people.filter((p) => p.kind === "in"),
    other = m.people.filter((p) => p.kind === "out" || p.kind === "blocked");
  const friends = people.filter((p) => p.follow && (p.access || 0) & 1);
  const byId = new Map(items.map((x) => [x.id, x]));
  const person = people.find((p) => p.uid === uid),
    item = byId.get(pid);
  const wish = (p: Person) => values(p, 1) || {};
  const chosen = friends.filter((p) => ids.includes(p.uid));
  const pool = chosen.length ? chosen : friends;
  const quick = Array.from(
    new Set([...prefs.pin, ...prefs.recent, ...friends.map((p) => p.uid)]),
  )
    .map((id) => friends.find((p) => p.uid === id))
    .filter((v): v is Person => !!v)
    .slice(0, 4);
  function index(group: Person[]) {
    const map = new Map<string, Person[]>();
    for (const p of group)
      for (const id of Object.keys(wish(p)))
        if (byId.has(id)) {
          if (!map.has(id)) map.set(id, []);
          map.get(id)!.push(p);
        }
    return map;
  }
  const hits = index(pool);
  const rows = Array.from(hits.keys(), (id) => byId.get(id)!)
    .filter((x) =>
      matches([x.name, x.title, ...x.tags, ...x.barcode].join(" "), q),
    )
    .sort((a, b) =>
      sort === "popular"
        ? hits.get(b.id)!.length - hits.get(a.id)!.length
        : a.name.localeCompare(b.name, "zh-TW"),
    );
  function save(p: Pref) {
    F(p);
    try {
      localStorage.setItem(key, JSON.stringify(p));
    } catch {
      E("本機無法保存偏好");
    }
  }
  function remember(list: string[]) {
    save({
      ...prefs,
      recent: [...new Set([...list, ...prefs.recent])].slice(0, 30),
    });
  }
  function show(k: string) {
    E("");
    Y("");
    M(k);
  }
  function close() {
    show("");
    if (/^#(add|invite=)/.test(location.hash))
      history.replaceState(null, "", "#friends");
  }
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (mode) {
      if (!d.open) d.showModal();
      d.scrollTop = 0;
      document.body.style.overflow = "hidden";
    } else d.close();
    return () => {
      document.body.style.overflow = "";
    };
  }, [mode, m.card?.code]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    B(true);
    E("");
    try {
      await fn();
    } catch {
      E("操作未完成，請確認連線與最新狀態。");
    } finally {
      B(false);
    }
  }
  function act(op: string, p: Person, v?: number) {
    run(async () => {
      await m.act(op, p, v);
      if (op === "delete" || op === "block") {
        save({
          pin: prefs.pin.filter((x) => x !== p.uid),
          recent: prefs.recent.filter((x) => x !== p.uid),
          groups: prefs.groups.map((g) => ({
            ...g,
            ids: g.ids.filter((id) => id !== p.uid),
          })),
        });
        if (mode) close();
      }
    });
  }
  function av(p: Person) {
    const i = Number.isInteger(+p.uid)
      ? +p.uid
      : [...p.uid].reduce((a, c) => a + c.charCodeAt(0), 0);
    const x = byId.get(portraits[i % portraits.length]);
    return x ? (
      <img className="headshot" alt="" src={photo(x)} />
    ) : (
      <b>{p.name[0]}</b>
    );
  }
  function go(t: number) {
    Q("");
    T(t);
    L(24);
    close();
  }
  function choose(a: string[]) {
    I(a);
    remember(a);
    L(24);
    Q("");
    close();
  }
  function settings(p: Person) {
    U(p.uid);
    remember([p.uid]);
    show("settings");
  }
  function pick() {
    D(chosen.map((p) => p.uid));
    A("");
    G(-1);
    show("pick");
  }
  const draftPeople = friends.filter((p) => draft.includes(p.uid)),
    count = index(draftPeople).size;
  const deal = deals.find(
    (d) => d.uid === uid && d.pid === pid && !!d.incoming === incoming,
  ) || { uid, pid, step: 0, incoming };
  const step = deal.step;
  const move = (n: number, text: string, secondary = false) => (
    <button
      disabled={busy}
      className={secondary ? "softbtn" : "gold big"}
      onClick={() =>
        run(async () => {
          await update(deal, n);
        })
      }
    >
      {text}
    </button>
  );
  const buyer = !incoming || m.demo,
    recipient = incoming || m.demo;
  const status = (p: Person, id: string) => {
    const c = values(p, 2);
    return !(Number(p.access) & 2)
      ? "收藏未分享"
      : !c
        ? "同步中"
        : c[id] === 1
          ? "已擁有"
          : c[id] === 2
            ? "未擁有"
            : "尚未確認";
  };
  const product = (x: Item) => (
    <button
      className="member"
      onClick={() => {
        close();
        open(x.id);
      }}
    >
      <img className="tiny" src={photo(x)} alt="" />
      <span>
        {x.name}
        <small>
          {x.country} · {x.size}　查看商品 ›
        </small>
      </span>
    </button>
  );
  if (!m.card) return <Circle model={m} />;
  return (
    <div className="hub">
      <div className="between">
        <h1>好友圈</h1>
        <button className="gold" onClick={() => show("add")}>
          ＋ 新增好友
        </button>
      </div>
      <div className="sections">
        {["好友願望", "我的好友", "代購進度"].map((n, i) => (
          <button key={n} aria-pressed={tab === i} onClick={() => go(i)}>
            {n}
            {i === 1 && pending.length > 0 && <em>{pending.length}</em>}
          </button>
        ))}
      </div>
      {!tab && (
        <>
          {search(
            q,
            (v) => {
              Q(v);
              L(24);
            },
            "搜尋款式、關鍵字或條碼",
          )}
          <div className="shortcuts">
            <button aria-pressed={!chosen.length} onClick={() => choose([])}>
              <i>
                <img width="36" alt="" src={pair} />
              </i>
              全部
            </button>
            {quick.map((p) => (
              <button
                key={p.uid}
                aria-pressed={chosen.includes(p)}
                onClick={() => choose([p.uid])}
              >
                {av(p)}
                <span>{p.name}</span>
              </button>
            ))}
            <button onClick={pick}>
              <i>
                {friends.length > quick.length
                  ? "+" + (friends.length - quick.length)
                  : "•••"}
              </i>
              更多
            </button>
          </div>
          <div className="between">
            <button onClick={pick}>
              {chosen.length ? "已選 " + chosen.length + " 位好友 · " : ""}共{" "}
              {rows.length} 款 ⌄
            </button>
            <select
              aria-label="商品排序"
              value={sort}
              onChange={(e) => S(e.target.value)}
            >
              <option value="popular">最多人想要</option>
              <option value="name">依名稱排序</option>
            </select>
          </div>
          <div className="tiles">
            {rows.slice(0, limit).map((x) => {
              const list = hits.get(x.id)!;
              return (
                <button
                  key={x.id}
                  onClick={() => {
                    P(x.id);
                    show("detail");
                  }}
                >
                  <div className="frame">
                    <img loading="lazy" src={photo(x)} alt="" />
                  </div>
                  <strong>{x.name}</strong>
                  <div className="pile">
                    {list.slice(0, 3).map((p) => (
                      <span key={p.uid}>{av(p)}</span>
                    ))}
                    <small>{list.length} 人想要</small>
                  </div>
                </button>
              );
            })}
          </div>
          {rows.length > limit && (
            <button className="softbtn" onClick={() => L(limit + 24)}>
              顯示更多
            </button>
          )}
          {!rows.length && (
            <div className="blank">
              {q
                ? "找不到符合條件的款式"
                : "追蹤好友後，這裡會顯示對方分享的願望。"}
              <button className="softbtn" onClick={() => (q ? Q("") : go(1))}>
                {q ? "清除搜尋" : "管理我的好友"}
              </button>
            </div>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          {search(q, Q, "搜尋好友")}
          {pending.length > 0 && <h3>好友申請　{pending.length}</h3>}
          {pending.map((p) => (
            <div className="member" key={p.uid}>
              {av(p)}
              <span>
                {p.name}
                <small>{new Date(p.expires!).toLocaleDateString()} 到期</small>
              </span>
              <button onClick={() => act("delete", p)}>婉拒</button>
              <button className="gold" onClick={() => act("accept", p)}>
                接受
              </button>
              <button
                aria-label={"封鎖" + p.name}
                onClick={() => confirm("封鎖這位收藏家？") && act("block", p)}
              >
                ⋯
              </button>
            </div>
          ))}
          {other.map((p) => (
            <div key={p.uid} className="member">
              {av(p)}
              <span>
                {p.name}
                <small>{p.kind === "out" ? "等待回覆" : "已封鎖"}</small>
              </span>
              {m.demo && p.kind === "out" && (
                <button onClick={() => act("accept", p)}>模擬對方接受</button>
              )}
              <button
                onClick={() =>
                  p.kind === "out" ? act("delete", p) : act("unblock", p)
                }
              >
                {p.kind === "out" ? "撤回" : "解除封鎖"}
              </button>
            </div>
          ))}
          <h3>我的好友　{people.length}</h3>
          {people
            .filter((p) => matches(p.name, q))
            .map((p) => (
              <button
                className="member"
                key={p.uid}
                onClick={() => settings(p)}
              >
                {av(p)}
                <span>
                  {p.name}
                  <small>
                    對方分享 · {scope[p.access || 0]}
                    {p.follow ? "　追蹤中" : ""}
                  </small>
                </span>
                ›
              </button>
            ))}
          {!people.length && (
            <button className="softbtn" onClick={() => show("add")}>
              分享我的名片
            </button>
          )}
        </>
      )}
      {tab === 2 && (
        <>
          {deals.map((d) => {
            const x = byId.get(d.pid),
              p = people.find((x) => x.uid === d.uid);
            return x && p ? (
              <button
                className="member"
                key={d.uid + d.pid + d.incoming}
                onClick={() => {
                  U(p.uid);
                  P(x.id);
                  H(!!d.incoming);
                  show("order");
                }}
              >
                <img className="tiny" src={photo(x)} alt="" />
                <span>
                  {x.name}
                  <small>
                    {d.incoming ? "請對方代購" : "幫忙代購"} · {p.name}
                  </small>
                </span>
                {stages[d.step]} ›
              </button>
            ) : null;
          })}
          {!deals.length && (
            <div className="blank">
              尚無代購紀錄
              <button className="softbtn" onClick={() => go(0)}>
                查看好友願望
              </button>
            </div>
          )}
        </>
      )}
      {reset && (
        <div className="blank">
          本機體驗版 · 好友與代購皆為模擬
          <br />
          <button onClick={reset}>重設示範資料</button>
        </div>
      )}
      {!mode && <p role="status">{error || m.error}</p>}
      <dialog
        ref={dialog}
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <div className="inner">
          <div className="between sheethead">
            <h2>
              {
                {
                  pick: "選擇好友",
                  add: "新增好友",
                  detail: "好友願望",
                  settings: "好友設定",
                  order: "代購進度",
                  catalog: "好友圖鑑",
                }[mode]
              }
            </h2>
            <button aria-label="關閉" onClick={close}>
              ×
            </button>
          </div>
          {mode === "pick" && (
            <>
              {search(query, Y, "搜尋好友姓名")}
              <div className="chips">
                {prefs.groups.map((g, i) => (
                  <button
                    key={i}
                    aria-pressed={edit === i}
                    onClick={() => {
                      D(g.ids);
                      A(g.name);
                      G(i);
                    }}
                  >
                    {g.name}
                  </button>
                ))}
                <button
                  onClick={() => {
                    G(-1);
                    A("");
                    D([]);
                  }}
                >
                  ＋ 新群組
                </button>
              </div>
              <div className="between">
                <input
                  aria-label="群組名稱"
                  placeholder="群組名稱"
                  maxLength={18}
                  value={label}
                  onChange={(e) => A(e.target.value)}
                />
                <button
                  disabled={!label.trim() || !draftPeople.length}
                  onClick={() => {
                    const groups = [...prefs.groups],
                      idx = edit < 0 ? groups.length : edit;
                    groups[idx] = {
                      name: label.trim(),
                      ids: draftPeople.map((p) => p.uid),
                    };
                    save({ ...prefs, groups });
                    G(idx);
                  }}
                >
                  {edit < 0 ? "儲存群組" : "更新"}
                </button>
                {edit >= 0 && (
                  <button
                    onClick={() => {
                      save({
                        ...prefs,
                        groups: prefs.groups.filter((_, i) => i !== edit),
                      });
                      G(-1);
                      A("");
                    }}
                  >
                    刪除
                  </button>
                )}
              </div>
              <small>群組和置頂只存在此裝置。可置頂 4 位好友。</small>
              <div className="between">
                <b>已選 {draftPeople.length} 位</b>
                <button onClick={() => D(friends.map((p) => p.uid))}>
                  全選
                </button>
                <button onClick={() => D([])}>清除</button>
              </div>
              {[...friends]
                .sort(
                  (a, b) =>
                    Number(prefs.pin.includes(b.uid)) -
                    Number(prefs.pin.includes(a.uid)),
                )
                .filter((p) => matches(p.name, query))
                .map((p) => (
                  <div key={p.uid} className="member">
                    <button
                      aria-label={"置頂" + p.name}
                      aria-pressed={prefs.pin.includes(p.uid)}
                      onClick={() => {
                        const pin = toggle(prefs.pin, p.uid).filter((i) =>
                          friends.some((p) => p.uid === i),
                        );
                        if (pin.length > 4)
                          return E("已置頂 4 人，請先取消一位。");
                        E("");
                        save({ ...prefs, pin });
                      }}
                    >
                      {prefs.pin.includes(p.uid) ? "★" : "☆"}
                    </button>
                    {av(p)}
                    <label>
                      <span>
                        {p.name}
                        <small>{Object.keys(wish(p)).length} 款願望</small>
                      </span>
                      <input
                        type="checkbox"
                        checked={draft.includes(p.uid)}
                        onChange={() => D(toggle(draft, p.uid))}
                      />
                    </label>
                  </div>
                ))}
              <div className="sticky">
                <button
                  className="gold big"
                  onClick={() => choose(draftPeople.map((p) => p.uid))}
                >
                  {draftPeople.length
                    ? "查看 " + count + " 款願望"
                    : "查看全部願望"}
                </button>
              </div>
            </>
          )}
          {mode === "add" && (
            <>
              <Circle model={m} />
              <button className="softbtn" onClick={() => go(1)}>
                查看好友申請與回覆 ›
              </button>
            </>
          )}
          {mode === "settings" && person && (
            <>
              <center>
                {av(person)}
                <h2>{person.name}</h2>
                <small>對方分享 · {scope[person.access || 0]}</small>
              </center>
              <button className="softbtn" onClick={() => show("catalog")}>
                查看圖鑑
              </button>
              <label className="member">
                <span>
                  追蹤好友<small>在商品頁顯示對方的狀態</small>
                </span>
                <input
                  className="switch"
                  type="checkbox"
                  disabled={busy}
                  checked={!!person.follow}
                  onChange={() => act("follow", person)}
                />
              </label>
              <h3>
                我分享給 {person.name} 的內容 ·{" "}
                {items[0]?.pin ? "徽章" : "娃娃"}
              </h3>
              {["願望清單", "圖鑑狀態"].map((t, i) => (
                <label className="member" key={t}>
                  <span>{t}</span>
                  <input
                    className="switch"
                    type="checkbox"
                    disabled={busy}
                    checked={!!((person.mask || 0) & (i + 1))}
                    onChange={() =>
                      act("share", person, (person.mask || 0) ^ (i + 1))
                    }
                  />
                </label>
              ))}
              {preview && (
                <details>
                  <summary>預覽對方看到的內容</summary>
                  {["願望清單", "收藏圖鑑"].map((t, i) => (
                    <div key={t}>
                      <b>{t}</b>
                      <p>
                        {(person.mask || 0) & (i + 1)
                          ? items
                              .filter((x) =>
                                i
                                  ? [1, 2].includes(preview[x.id]?.status)
                                  : preview[x.id]?.like,
                              )
                              .map(
                                (x) =>
                                  x.name +
                                  (i
                                    ? preview[x.id].status === 1
                                      ? "（已收藏）"
                                      : "（未擁有）"
                                    : ""),
                              )
                              .join("、") || "尚無紀錄"
                          : "未分享"}
                      </p>
                    </div>
                  ))}
                </details>
              )}
              <p>變更立即生效。照片、價格、數量與備註保持私人。</p>
              <div className="between">
                {["解除好友", "封鎖"].map((x, i) => (
                  <button
                    key={x}
                    onClick={() =>
                      confirm(x + "並停止分享？") &&
                      act(i ? "block" : "delete", person)
                    }
                  >
                    {x}
                  </button>
                ))}
              </div>
            </>
          )}
          {mode === "catalog" && person && (
            <>
              {search(query, Y, "搜尋名稱、標籤、條碼")}
              {!person.access && <p>對方尚未分享。</p>}
              {items
                .filter(
                  (x) =>
                    (wish(person)[x.id] || values(person, 2)) &&
                    matches(
                      [x.name, x.title, ...x.tags, ...x.barcode].join(" "),
                      query,
                    ),
                )
                .slice(0, limit)
                .map((x) => (
                  <div key={x.id}>
                    {product(x)}
                    <small>
                      {person.name} · {status(person, x.id)}
                      {wish(person)[x.id] ? " · 想要" : ""}
                    </small>
                  </div>
                ))}
              {limit < items.length && values(person, 2) && (
                <button onClick={() => L(limit + 24)}>顯示更多</button>
              )}
            </>
          )}
          {mode === "detail" && item && (
            <>
              <div className="heroPic">
                <img src={photo(item)} alt={item.name} />
              </div>
              {product(item)}
              <h3>誰想要這一款？</h3>
              {hits.get(pid)?.map((p) => {
                const d = deals.find(
                  (x) => !x.incoming && x.uid === p.uid && x.pid === pid,
                );
                return (
                  <div className="member" key={p.uid}>
                    {av(p)}
                    <span>
                      {p.name}
                      <small>{status(p, pid)}</small>
                    </span>
                    <button
                      className={d ? "" : "gold"}
                      onClick={() => {
                        U(p.uid);
                        H(false);
                        show("order");
                      }}
                    >
                      {d ? stages[d.step] + " ›" : "詢問代購"}
                    </button>
                  </div>
                );
              })}
            </>
          )}
          {mode === "order" && person && item && (
            <>
              <h2>
                {incoming ? "請" : "幫"}
                {person.name}代購
              </h2>
              {product(item)}
              {!step ? (
                <p>願望不代表同意購買。送出詢問後，請等待對方確認。</p>
              ) : (
                <>
                  <h3>{stages[step]}</h3>
                  <ol>
                    {["送出詢問", "確認代購", "買到商品", "好友收貨"].map(
                      (t, i) => (
                        <li
                          key={t}
                          className={step > i && step <= 4 ? "done" : ""}
                        >
                          {t}
                        </li>
                      ),
                    )}
                  </ol>
                </>
              )}
              {(!step || step >= 5) &&
                buyer &&
                move(1, m.demo ? "送出模擬詢問" : "送出詢問")}
              {step === 1 && recipient && (
                <>
                  {move(2, m.demo ? "模擬好友同意" : "同意代購")}
                  {move(5, "婉拒", true)}
                </>
              )}
              {step === 2 && buyer && move(3, "標記為已買到")}
              {step === 3 &&
                recipient &&
                move(4, m.demo ? "模擬好友確認收貨" : "確認收貨")}
              {buyer && (step === 1 || step === 2) && move(6, "取消代購", true)}
              <button className="softbtn" onClick={() => go(2)}>
                全部代購進度
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </dialog>
    </div>
  );
}
