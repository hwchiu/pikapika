import { useState } from "react";
import { doc, runTransaction, setDoc, deleteDoc } from "firebase/firestore";
import { auth, db } from "./firebase";
import type { Product, Row } from "./main";
import { fold } from "./Filters";
import { pic } from "./panels";
import data from "./pins.json";
import "./books.css";

export function pinImageFallback(e: React.SyntheticEvent) {
  const image = e.target;
  if (
    image instanceof HTMLImageElement &&
    image.src.startsWith("https://pokemonpin.com/")
  )
    image.src = "/pins/pending.svg";
}
export type Pin = (typeof data)[number];

const areas: Record<string, [string, number, number]> = {
  東京: ["關東", 62, 60],
  池袋: ["關東", 62, 60],
  晴空塔: ["關東", 62, 60],
  札幌: ["北海道", 80, 14],
  大阪: ["關西", 30, 62],
  京都: ["關西", 30, 62],
  廣島: ["中國地方", 13, 49],
  香川: ["四國", 29, 84],
  "東京 DX": ["關東", 62, 60],
  橫濱: ["關東", 65, 79],
  福岡: ["九州", 12, 72],
  沖繩: ["沖繩", 12, 93],
  東北: ["東北", 71, 41],
  東京灣: ["關東", 72, 65],
  金澤: ["中部", 40, 45],
  名古屋: ["中部", 46, 48],
  "大阪 DX": ["關西", 30, 62],
};
// Optional private archive, with the same stable filenames as the offline checklist.
const localPhotos = import.meta.glob<string>("./pin-photos/*.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});
function resolvePhoto(pin: Pin, url: string) {
  const index = pin.photoUrls.indexOf(url);
  if (index < 0) return url;
  return (
    localPhotos[
      "./pin-photos/" + pin.id + (index === 0 ? "" : "-2025") + ".jpg"
    ] ?? url
  );
}
export const pins: Product[] = data
  .filter((p) => p.published)
  .map((pin) => ({
    pin,
    id: pin.id,
    name: pin.nameZh,
    title: pin.nameJa || pin.branchEn,
    original: pin.branchJa || pin.branchEn,
    brand: "Pokémon Center",
    country: areas[pin.branchZh]?.[0] ?? pin.countryZh,
    place: pin.branchZh,
    region: pin.prefectureZh,
    tags: [
      pin.branchZh,
      pin.category,
      pin.scopeAtLaunch === "branch_only"
        ? "明文限定"
        : pin.scopeAtLaunch === "branch_listed"
          ? "分店單列"
          : "收藏資料",
      pin.countryZh,
      pin.branchEn,
      ...pin.motif.split("・"),
      "徽章",
    ],
    barcode: [],
    year: pin.year,
    size: pin.branchZh,
    date: pin.releaseDate ?? String(pin.year),
    image: resolvePhoto(pin, pin.imageUrl),
    family: pin.branchId,
    source: pin.sourceUrl,
    series: pin.core ? "常設店徽章" : "延伸收藏",
  }));
const branches = (list: Product[]) =>
  list.filter((p, i) => list.findIndex((x) => x.family === p.family) === i);
export const pinSales = pins.map((p) => ({
  date: p.date,
  productId: p.id,
  url: p.source,
  method: p.pin!.evidence,
}));
export async function changePin(id: string, op: string, d: Row) {
  const uid = auth.currentUser?.uid;
  if (!uid || !pins.some((p) => p.id === id)) throw Error("請重新登入");
  const ref = doc(db, "users", uid, "pinCollection", id);
  await runTransaction(db, async (tx) => {
    const row = {
      status: 0,
      quantity: 0,
      like: false,
      acquired: "",
      notes: "",
      ...(await tx.get(ref)).data(),
    };
    if (op === "wish") row.like = d.like;
    else if (op === "status") {
      if (row.quantity) throw Error("收藏已更新");
      row.status = d.status;
      row.quantity = d.status === 1 ? Math.max(row.quantity, 1) : 0;
    } else if (op === "notes") {
      row.notes = d.notes;
      row.acquired = d.acquired;
    } else throw Error("未知操作");
    tx.set(
      ref,
      op === "wish"
        ? row
        : { ...row, revision: ((row as Row).revision || 0) + 1 },
    );
  });
}
type Action = (id: string, op: string, d?: Row) => void;
export function PinDetail({
  p,
  r,
  act,
  visited,
  busy,
  message,
}: {
  p: Product;
  r: Row;
  act: Action;
  visited: boolean;
  busy: boolean;
  message: string;
}) {
  const pin = p.pin!;
  const [photo, choose] = useState(0);
  const images = [
    ...new Set([
      p.image,
      ...pin.photoUrls.map((url) => resolvePhoto(pin, url)),
    ]),
  ];
  return (
    <section className="pinDetail" onErrorCapture={pinImageFallback}>
      <img key={photo} src={images[photo] || p.image} alt={p.name} />
      {images.length > 1 && (
        <div className="bookActions">
          {images.map((url, i) => (
            <button
              key={url}
              className="pill"
              aria-pressed={photo === i}
              onClick={() => choose(i)}
            >
              {!i ? "商品圖" : pin.branchZh === "廣島" ? "2025 背卡" : "包裝照"}
            </button>
          ))}
        </div>
      )}
      <small>
        {pin.countryZh}　/　{pin.prefectureZh} · {pin.category}
      </small>
      <h2>{p.name}</h2>
      <p>{pin.motif}</p>
      {pin.nameJa && <p>{pin.nameJa}</p>}
      <fieldset disabled={busy}>
        <div className="bookActions">
          {!r.quantity && (
            <button
              className="pill"
              onClick={() =>
                act(p.id, "status", { status: r.status === 2 ? 0 : 2 })
              }
            >
              {r.status === 2 ? "改為待盤點" : "標記未擁有"}
            </button>
          )}
          <button
            className="pill"
            onClick={() => act(p.id, "visit", { visited: !visited })}
          >
            {visited ? "已到訪 · 取消紀錄" : "記錄親自到訪"}
          </button>
        </div>
        {r.quantity > 0 ? (
          <details className="myUnits">
            <summary>我的徽章 · {r.quantity} 枚</summary>
            <button
              className="pill"
              disabled={r.quantity >= 999}
              onClick={() => act(p.id, "increase")}
            >
              ＋ 新增一枚
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act(
                  p.id,
                  "notes",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <label>
                取得日期
                <input type="date" name="acquired" defaultValue={r.acquired} />
              </label>
              <label>
                私人故事
                <textarea name="notes" maxLength={500} defaultValue={r.notes} />
              </label>
              <button className="pill">儲存紀錄</button>
            </form>
          </details>
        ) : (
          (r.notes || r.acquired || r.lastRemovedAt) && (
            <details>
              <summary>收藏歷史</summary>
              <p>
                {r.acquired} {r.notes}
              </p>
              <p>重新收藏會保留原有紀錄。</p>
            </details>
          )
        )}
      </fieldset>
      <p role="status">{message}</p>
      <h3>發售紀錄</h3>
      <p>
        {p.date}　{pin.price ? pin.currency + " " + pin.price : "價格待查"}{" "}
        {pin.tax === "included" ? "含稅" : pin.tax === "excluded" ? "未稅" : ""}
      </p>
      <p>{pin.evidence}。歷史標價，庫存未知。</p>
      <a target="_blank" rel="noreferrer" href={p.source}>
        {pin.officialProduct ? "官方發售公告" : "收藏紀錄"} ↗
      </a>
      {pin.note && <p>{pin.note}</p>}
      {pin.officialContext && (
        <a target="_blank" rel="noreferrer" href={pin.officialContext}>
          官方分店資訊 ↗
        </a>
      )}
      <p>
        圖片來源　
        <a target="_blank" rel="noreferrer" href={pin.references[0]}>
          PokéPins ↗
        </a>
        {pin.imageUrl.startsWith("/") ? " · Pokémon 官方" : ""}
      </p>
    </section>
  );
}
export function visitBranch(id: string, visited: boolean) {
  const ref = doc(
    db,
    "users",
    auth.currentUser!.uid,
    "visits",
    pins.find((p) => p.id === id)!.family,
  );
  return visited ? setDoc(ref, { visited: true }) : deleteDoc(ref);
}
import selections from "./plushSets.json";
const sets: [string, string[]][] = selections.map((s) => [s.name, s.members]);
type Props = {
  products: Product[];
  records: Record<string, Row>;
  visits: Row[];
  show: Row;
  items: Row[];
  open: (id: string) => void;
  act: Action;
  badges: boolean;
  busy: boolean;
  buttons: (p: Product) => React.ReactNode;
};
export function Shelf({
  products,
  records,
  visits,
  show,
  items,
  open,
  act,
  badges,
  busy,
  buttons,
}: Props) {
  const [mode, change] = useState(""),
    [slot, select] = useState(1),
    [group, set] = useState(0),
    [region, area] = useState(""),
    [strict, only] = useState(false),
    [point, focus] = useState("");
  const own = products.filter((p) => records[p.id]?.status === 1),
    qty = own.reduce((n, x) => n + (records[x.id].quantity || 1), 0);
  const find = (id: string) => products.find((x) => x.id === id);
  const ownedIds = new Set(own.map((p) => p.id));
  const eligible = (ids: string[] = []) => ids.filter((id) => ownedIds.has(id));
  const cover = [
      ...new Set([...eligible(show.cover), ...own.map((p) => p.id)]),
    ].slice(0, 3),
    rank = eligible(show.rank);
  const gallery = (id: string) => (
    <button key={id} onClick={() => open(id)}>
      <img src={pic(find(id)!)} alt={find(id)!.name} />
    </button>
  );
  const toggle = (v: string) => change(mode === v ? "" : v);
  const seen = (p: Product) => visits.some((x) => x.id === p.family);
  const filtered = pins.filter(
    (p) =>
      (!region || region === p.country) &&
      (!strict || p.tags.includes("明文限定")),
  );
  const active =
    filtered.find((x) => x.family === point) ||
    filtered.find((x) => x.pin!.country === "JP") ||
    filtered[0];
  const places = branches(filtered);
  const japan = places.filter((p) => p.pin!.country === "JP");
  const regions = [...new Set(japan.map((p) => p.country))];
  const tile = (p: Product, label = p.pin ? p.name : p.place) => (
    <article
      key={p.id}
      className={records[p.id]?.status === 1 ? "card collected" : "card"}
    >
      <button className="open" onClick={() => open(p.id)}>
        <img className="pic" src={pic(p)} alt={p.name} />
        <span className="name">{label}</span>
        {p.pin && (
          <small>
            {p.year} · {p.country}
            {seen(p) ? " · 已到訪" : ""}
          </small>
        )}
      </button>
      {buttons(p)}
    </article>
  );
  if (badges)
    return (
      <section className="shelf">
        <div className="exhibit passport">
          <div>
            <small>POKÉMON CENTER　/　WORLD</small>
            <h2>分店徽章護照</h2>
            <p>
              收藏 {new Set(own.map((x) => x.family)).size} 店 · {own.length} 款
              · {qty} 枚
            </p>
            <button onClick={() => toggle("visit")}>
              到訪紀錄　{visits.length}
            </button>
          </div>
          <div className="seal">{gallery(pins[0].id)}</div>
        </div>
        {mode === "visit" && (
          <div className="bookActions">
            {branches(pins).map((p) => (
              <button
                key={p.id}
                className="pill"
                aria-pressed={seen(p)}
                onClick={() => act(p.id, "visit", { visited: !seen(p) })}
              >
                {p.place} {seen(p) ? "✓" : "＋"}
              </button>
            ))}
          </div>
        )}
        <div className="bookActions">
          <button
            className="pill"
            aria-pressed={mode !== "map"}
            onClick={() => change("")}
          >
            展示盤
          </button>
          <button
            className="pill"
            aria-pressed={mode === "map"}
            onClick={() => change("map")}
          >
            地圖
          </button>
          <select
            aria-label="分店地區"
            value={region}
            onChange={(e) => area(e.target.value)}
          >
            <option value="">全部地區</option>
            {[...new Set(pins.map((x) => x.country))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            className="pill"
            aria-pressed={strict}
            onClick={() => only(!strict)}
          >
            明文限定
          </button>
        </div>
        {!active ? (
          <p>此區尚無符合的紀錄。</p>
        ) : mode === "map" ? (
          <>
            <div className="bookActions">
              {places.map((p) => (
                <button
                  className="pill"
                  key={p.family}
                  aria-pressed={active.family === p.family}
                  onClick={() => focus(p.family)}
                >
                  {p.place}
                </button>
              ))}
            </div>
            <div
              className={
                "bookMap" + (active.pin!.country === "JP" ? "" : " overseas")
              }
            >
              {active.pin!.country === "JP" ? (
                <div>
                  {regions.map((name) => {
                    const p = japan.find((x) => x.country === name)!;
                    const [, x, y] = areas[p.place];
                    return (
                      <button
                        key={name}
                        style={{ left: x + "%", top: y + "%" }}
                        aria-pressed={active.country === name}
                        onClick={() => focus(p.family)}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <section>
                  <small>
                    {active.pin!.countryZh} / {active.pin!.branchEn}
                  </small>
                  <h2>{active.place}</h2>
                  <p>
                    {active.pin!.category === "快閃店" ? "快閃店" : "歷代店藏"}
                  </p>
                </section>
              )}
              {tile(active, active.place)}
            </div>
            {filtered.some(
              (p) => p.family === active.family && p !== active,
            ) && (
              <>
                <h3>{active.place} · 其他版本</h3>
                <div className="tiles">
                  {filtered
                    .filter((p) => p.family === active.family && p !== active)
                    .map((p) => tile(p, p.name))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="tiles">{filtered.map((p) => tile(p))}</div>
        )}
        <p>名錄持續整理中 · 到訪與收藏分開記錄</p>
      </section>
    );
  const editing = mode === "cover" && cover.length > 0;
  const target = Math.min(slot, cover.length - 1);
  const position = (i: number) =>
    cover.length === 1 ? "主角" : ["左側", "主角", "右側"][i];
  function chooseCover(id: string) {
    if (!editing || busy || !ownedIds.has(id) || cover[target] === id) return;
    const next = [...cover],
      from = cover.indexOf(id);
    if (from >= 0) next[from] = cover[target];
    next[target] = id;
    act("plush", "display", { cover: next });
  }
  const dated = items
    .filter((x) => x.acquired && ownedIds.has(x.productId))
    .sort((a, b) => String(a.acquired).localeCompare(b.acquired));
  const counts = (xs: string[]) =>
    Object.entries(
      xs.reduce<Record<string, number>>((m, k) => {
        m[k] = (m[k] || 0) + 1;
        return m;
      }, {}),
    ).sort((a, b) => b[1] - a[1]);
  const shown = sets[group][1].map(find).filter((x): x is Product => !!x);
  return (
    <section className="shelf">
      <div className="exhibit">
        <div>
          <small>MY COLLECTION　/　025</small>
          <h2>我的收藏館</h2>
          <p>
            已收藏 {own.length} 款 · 共 {qty} 隻
          </p>
          {own.length > 0 && (
            <button
              disabled={busy}
              onClick={() => {
                select(1);
                toggle("cover");
              }}
            >
              {editing ? "完成" : "編輯代表作"}
            </button>
          )}
        </div>
        <div className="stage" role="group" aria-label="代表作展示台">
          {cover.map((id, i) => {
            const doll = find(id)!;
            const active = editing && target === i;
            return (
              <button
                key={i}
                disabled={busy}
                aria-label={"更換" + position(i) + "代表作，" + doll.name}
                aria-pressed={active}
                onClick={() => {
                  select(i);
                  change("cover");
                }}
              >
                <img src={pic(doll)} alt={doll.name} />
                <span className="stageMark" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path
                      d={
                        active
                          ? "M5 12l4 4L19 6"
                          : "M4 16L16 4l4 4L8 20H4zM13 7l4 4"
                      }
                    />
                  </svg>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {editing && (
        <CoverPicker
          own={own}
          cover={cover}
          target={target}
          position={position}
          disabled={busy}
          choose={chooseCover}
          open={open}
        />
      )}
      <div className="bookActions">
        <h3>我的收藏冊</h3>
        <button className="pill" onClick={() => toggle("rank")}>
          我的成就
        </button>
      </div>
      {mode === "rank" && (
        <>
          <p>
            收藏足跡　
            {counts(own.map((p) => p.country))
              .map(([n, c]) => n + " " + c + " 款")
              .join(" · ")}
          </p>
          <p>
            最早取得　
            {dated.length
              ? find(dated[0].productId)?.name + " · " + dated[0].acquired
              : "尚無日期"}
          </p>
          <p>
            取得年份　
            {counts(dated.map((x) => String(x.acquired).slice(0, 4)))
              .map(([y, c]) => y + " 年 " + c + " 件")
              .join(" · ")}
          </p>
          <p>
            常見標籤　
            {counts(own.flatMap((x) => x.tags))
              .slice(0, 3)
              .map((x) => x[0])
              .join("、")}
          </p>
          <h3>珍藏 Top 10</h3>
          <p>按順序選擇，再點一次移除。</p>
        </>
      )}
      {mode === "rank" && (
        <div className="pickerBook">
          {[...new Set([...rank, ...own.map((x) => x.id)])].map((id) => (
            <button
              key={id}
              disabled={busy || (rank.length >= 10 && !rank.includes(id))}
              onClick={() => {
                act("plush", "display", {
                  rank: rank.includes(id)
                    ? rank.filter((x) => x !== id)
                    : [...rank, id],
                });
              }}
            >
              <img src={pic(find(id)!)} alt={find(id)!.name} />
              {rank.includes(id) && "#" + (rank.indexOf(id) + 1)}
            </button>
          ))}
        </div>
      )}
      {shown.length > 0 && (
        <div className="albums">
          <div>
            <h3>
              {sets[group][0]}　{eligible(sets[group][1]).length} /{" "}
              {shown.length} 款
            </h3>
            <progress
              max={shown.length || 1}
              value={eligible(sets[group][1]).length}
            />
            <div className="tiles">
              {shown.map((p, i) =>
                tile(
                  p,
                  group
                    ? p.name
                    : ["男生娃娃", "女生娃娃", "男生吊飾", "女生吊飾"][i],
                ),
              )}
            </div>
          </div>
          <div>
            {sets.map(([name, ids], i) => {
              const first = find(ids[0]),
                n = eligible(ids).length;
              return (
                first && (
                  <button
                    key={name}
                    onClick={() => set(i)}
                    aria-pressed={group === i}
                  >
                    <img src={pic(first)} alt="" />
                    {name}
                    <small>
                      {n === 4 ? "選輯完成" : n === 3 ? "還差一款" : n + " / 4"}
                    </small>
                  </button>
                )
              );
            })}
          </div>
        </div>
      )}
      <p>主題選輯僅統計所列款式。</p>
    </section>
  );
}

function CoverPicker({
  own,
  cover,
  target,
  position,
  disabled,
  choose,
  open,
}: {
  own: Product[];
  cover: string[];
  target: number;
  position: (i: number) => string;
  disabled: boolean;
  choose: (id: string) => void;
  open: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const words = fold(query.trim()).split(/\s+/);
  const matches = own.filter((p) => {
    const name = fold(
      [p.name, p.title, p.year, ...p.tags, ...p.barcode].join(" "),
    );
    return words.every((word) => name.includes(word));
  });
  return (
    <section className="coverPicker" aria-label="挑選代表作">
      <div className="coverHeading">
        <strong aria-live="polite">更換{position(target)}代表作</strong>
        <button onClick={() => open(cover[target])}>查看這款 ›</button>
      </div>
      {own.length === 1 ? (
        <p>目前只有這一款，收藏更多娃娃後就能替換。</p>
      ) : (
        <>
          <p>點上方娃娃切換位置，選到已展示的款式會互換。</p>
          {own.length > 3 && (
            <input
              type="search"
              aria-label="搜尋可展示的娃娃"
              placeholder="搜尋收藏名稱、年份或條碼"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <div className="pickerBook" key={query}>
            {matches.map((p) => {
              const from = cover.indexOf(p.id),
                here = from === target;
              return (
                <button
                  key={p.id}
                  disabled={disabled || here}
                  aria-pressed={here}
                  onClick={() => choose(p.id)}
                >
                  <img loading="lazy" src={pic(p)} alt="" />
                  <span>{p.name}</span>
                  {from >= 0 && (
                    <small>
                      {here ? "目前展示" : position(from) + " · 互換"}
                    </small>
                  )}
                </button>
              );
            })}
          </div>
          {!matches.length && (
            <p role="status">沒有符合的收藏，試試其他關鍵字。</p>
          )}
        </>
      )}
    </section>
  );
}
