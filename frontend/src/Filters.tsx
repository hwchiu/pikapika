import { useState, useRef, useEffect } from "react";
import type { Product } from "./main";
import { pic } from "./panels";

const defaults = {
  country: "地區",
  year: "年份",
  size: "類型",
  tags: "主題",
  brand: "品牌",
  source: "來源",
};
type Key = keyof typeof defaults;
export type Filters = Partial<Record<Key, string>>;
const sections: Key[] = ["country", "year", "size", "tags", "brand"];
// Prefer the curated example if it is present in this result set.
const samples: Record<string, string> = {
  吊飾: "c0809f7a",
  小型: "01af5d66",
  標準: "21ad660d",
  大型: "c83fd3d5",
  超大型: "2ad22ff4",
  其他: "009dc911",
  待確認: "v1-2",
};
const order: Partial<Record<Key, string[]>> = {
  country: ["日本", "台灣", "香港", "韓國", "美國", "中國", "泰國", "新加坡"],
  size: ["吊飾", "小型", "標準", "大型", "超大型", "其他", "待確認"],
  tags: [
    "京都",
    "東京",
    "斗篷",
    "帽子",
    "聖誕節",
    "睡覺",
    "母",
    "公",
    "萬聖節",
    "機場",
    "開幕紀念",
    "景品",
  ],
};
export const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("臺", "台")
    .replaceAll("皮卡丘", "pikachu")
    .replaceAll("ピカチュウ", "pikachu");
function values(p: Product, k: Key) {
  if (k === "source") return [];
  if (k === "tags") return p.tags;
  return [String(p[k] || "待確認")];
}
export function matches(p: Product, f: Filters, except?: Key) {
  return sections.every(
    (k) => k === except || !f[k] || values(p, k).includes(f[k]!),
  );
}
const nameOf = (k: Key, v: string) =>
  k === "tags" && ["母", "公"].includes(v) ? v + "皮卡丘" : v;
function change(f: Filters, k: Key, v: string) {
  const next = { ...f };
  if (!v || next[k] === v) delete next[k];
  else next[k] = v;
  return next;
}
const arrow = (
  <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="m3 6 5 5 5-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);
type Data = {
  products: Product[];
  base: Product[];
  sources: string[];
  references: string[][];
};
function filterLabels(data: Data) {
  return data.products[0]?.pin ? { ...defaults, size: "分店" } : defaults;
}
function Options({
  field: k,
  data,
  filters,
  full,
  choose,
}: {
  field: Key;
  data: Data;
  filters: Filters;
  full: boolean;
  choose: (f: Filters) => void;
}) {
  const labels = filterLabels(data);
  const [term, search] = useState(""),
    [expanded, expand] = useState(false);
  const counts = new Map<string, number>(),
    images = new Map<string, Product>();
  const count = (v: string) => counts.set(v, (counts.get(v) || 0) + 1);
  if (k === "source") data.references.forEach((r) => count(r[0]));
  else
    for (const p of data.base) {
      if (!matches(p, filters, k)) continue;
      for (const v of new Set(values(p, k))) {
        count(v);
        if (
          p.image &&
          (!images.has(v) || (k === "size" && samples[v] === p.id))
        )
          images.set(v, p);
      }
    }
  const priority = order[k] || [];
  const rank = (v: string) =>
    priority.includes(v) ? priority.indexOf(v) : 100;
  const list = Array.from(
    new Set(
      k === "source"
        ? data.sources
        : data.products.flatMap((p) => values(p, k)),
    ),
  )
    .filter((v) => v && fold(nameOf(k, v)).includes(fold(term.trim())))
    .sort((a, b) =>
      k === "year"
        ? Number(a === "待確認") - Number(b === "待確認") || b.localeCompare(a)
        : Number(filters[k] === b) - Number(filters[k] === a) ||
          Number(counts.has(b)) - Number(counts.has(a)) ||
          rank(a) - rank(b) ||
          (counts.get(b) || 0) - (counts.get(a) || 0),
    );
  const visual = k === "size" || k === "tags",
    wide = k === "brand" || k === "source";
  const cap =
    full || expanded || term.trim() || k === "year"
      ? list.length
      : wide
        ? 6
        : 8;
  return (
    <>
      {(k === "tags" || k === "brand") && (
        <label className="lookup">
          <input
            type="search"
            placeholder={"搜尋" + labels[k]}
            aria-label={"搜尋" + labels[k]}
            value={term}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      )}
      <div className="choiceArea">
        <div
          className={"choices " + (visual ? "pictures" : wide ? "brands" : "")}
        >
          {list.slice(0, cap).map((v) => {
            const n = counts.get(v) || 0,
              on = filters[k] === v,
              p = images.get(v);
            return (
              <button
                key={v}
                aria-pressed={on}
                disabled={!on && !n}
                onClick={() => choose(change(filters, k, v))}
              >
                {visual && p && <img alt="" src={pic(p)} loading="lazy" />}
                <span>{nameOf(k, v)}</span>
                {k !== "year" && <small>{n}</small>}
              </button>
            );
          })}
        </div>
        {!list.length && <p>沒有符合的選項</p>}
        {cap < list.length && (
          <button className="unfold" onClick={() => expand(true)}>
            顯示全部{labels[k]}（{list.length}）
          </button>
        )}
      </div>
    </>
  );
}

export function Discover({
  data,
  other,
  filters,
  total,
  apply,
  reset,
}: {
  data: Data;
  other: boolean;
  filters: Filters;
  total: number;
  apply: (f: Filters) => void;
  reset: () => void;
}) {
  const labels = filterLabels(data);
  const [active, open] = useState<Key | null>(null),
    [draft, edit] = useState<Filters | null>(null);
  const origin = useRef(0),
    bar = useRef<HTMLDivElement>(null);
  const more = active === "tags" || active === "brand";
  function finish(save: boolean) {
    if (save && draft) apply(draft);
    edit(null);
    open(null);
    requestAnimationFrame(() => {
      window.scrollTo(0, origin.current);
      bar.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    if (!active && !draft) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        if (draft) finish(false);
        else open(null);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [active, draft]);
  if (draft) {
    const n = data.base.filter((p) => matches(p, draft)).length;
    return (
      <section id="advanced" aria-label="完整篩選">
        <div className="advBar">
          <button autoFocus onClick={() => finish(false)}>
            ‹ 返回
          </button>
          <h2>完整篩選</h2>
          <button onClick={() => edit({})}>清除</button>
        </div>
        {sections.map((k) => (
          <details
            key={k}
            open={active === k}
            onToggle={(e) => {
              const expanded = e.currentTarget.open;
              open((prev) => (expanded ? k : prev === k ? null : prev));
            }}
          >
            <summary>
              {labels[k]}
              <span>{draft[k] ? nameOf(k, draft[k]!) : "不限"}</span>
              {arrow}
            </summary>
            {active === k && (
              <Options
                data={data}
                field={k}
                filters={draft}
                full
                choose={edit}
              />
            )}
          </details>
        ))}
        <div className="advAction">
          <button id="viewList" disabled={!n} onClick={() => finish(true)}>
            查看 {n.toLocaleString()} 筆結果
          </button>
        </div>
      </section>
    );
  }
  const keys: Key[] = other ? ["source"] : ["country", "year", "size", "tags"];
  const selected = Object.keys(filters) as Key[];
  const extra = selected.filter((k) => k === "brand" || k === "tags").length;
  return (
    <section id="discover" aria-label="篩選圖鑑">
      <div className="filterRow">
        <div id="shortcuts" ref={bar}>
          {keys.map((k) => {
            const expanded = k === "tags" ? more : active === k;
            return (
              <button
                key={k}
                className={
                  (k === "tags" ? extra : filters[k]) ? "hasValue" : ""
                }
                aria-expanded={expanded}
                onClick={() => open(expanded ? null : k)}
              >
                <span>{k === "tags" ? "更多" : filters[k] || labels[k]}</span>
                {k === "tags" && !!extra && <b>{extra}</b>}
                {arrow}
              </button>
            );
          })}
        </div>
        <span className="count" aria-live="polite">
          {total.toLocaleString()} 筆結果
        </span>
      </div>
      {active && (
        <div id="lens">
          <div className="lensTop">
            {more ? (
              <div className="segments">
                {(["tags", "brand"] as const).map((k) => (
                  <button
                    key={k}
                    aria-pressed={active === k}
                    onClick={() => open(k)}
                  >
                    {labels[k]}
                  </button>
                ))}
              </div>
            ) : (
              <strong>選擇{labels[active]}</strong>
            )}
            {!other && (
              <button
                id="allChoices"
                onClick={() => {
                  origin.current = window.scrollY;
                  edit(filters);
                  window.scrollTo(0, 0);
                }}
              >
                完整篩選 ↗
              </button>
            )}
          </div>
          <Options
            key={active}
            field={active}
            data={data}
            filters={filters}
            full={false}
            choose={(f) => {
              apply(f);
              open(null);
            }}
          />
        </div>
      )}
      {!!selected.length && (
        <div id="chips">
          {selected.map((k) => (
            <button
              key={k}
              aria-label={"移除" + labels[k] + filters[k]}
              onClick={() => apply(change(filters, k, ""))}
            >
              {nameOf(k, filters[k]!)}
              <span>×</span>
            </button>
          ))}
          <button
            data-i="all"
            onClick={() => {
              reset();
              open(null);
            }}
          >
            全部清除
          </button>
        </div>
      )}
    </section>
  );
}
