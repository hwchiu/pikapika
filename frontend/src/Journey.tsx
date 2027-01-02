import { useEffect, useMemo, useRef, useState } from "react";
import type { Product, Row } from "./main";
import { grace } from "../../functions/src/ownership";
import { pic } from "./panels";
import { mountJourney } from "./travel.js";
import "./travel.css";

type Props = {
  active: boolean;
  uid?: string;
  products: Product[];
  records: Record<string, Row>;
  launch: () => void;
  collect: () => void;
};
export function Journey({
  active,
  uid,
  products,
  records,
  launch,
  collect,
}: Props) {
  const root = useRef<HTMLDivElement>(null),
    pop = useRef<HTMLDialogElement>(null);
  const mounted = useRef<ReturnType<typeof mountJourney> | null>(null);
  const [reward, setReward] = useState(0);
  const data = useMemo(
    () => products.map((p) => ({ id: p.id, name: p.name, url: pic(p) })),
    [products],
  );
  const [tick, refresh] = useState(Date.now);
  useEffect(() => {
    const now = Date.now();
    const times = Object.values(records)
      .map((r) => r.pendingAt + grace)
      .filter((at) => at > tick);
    if (!times.length) return;
    const timer = setTimeout(
      () => refresh(Date.now()),
      Math.max(0, Math.min(...times) - now),
    );
    return () => clearTimeout(timer);
  }, [records, tick]);
  const rows = useMemo(
    () =>
      Object.entries(records)
        .filter(
          ([, r]) =>
            r.firstOwnedAt != null ||
            (r.status === 1 &&
              (r.pendingAt == null || r.pendingAt + grace <= tick)),
        )
        .map(([id, r]) => ({ id, at: r.firstOwnedAt ?? r.pendingAt ?? 0 }))
        .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
        .map(({ id, at }) => ({
          id,
          date: at ? new Date(at).toLocaleDateString("sv-SE") : "",
        })),
    [records, tick],
  );
  // Only a provisional encounter observed during this session can open a reward.
  // Hydrating previously earned badges on login/reload must never navigate away.
  const pending = useRef(new Set<string>());
  const prev = useRef(rows.length);
  useEffect(() => {
    const crossed = Math.floor(rows.length / 5) > Math.floor(prev.current / 5);
    const settled = rows.some((row) => pending.current.has(row.id));
    prev.current = rows.length;
    pending.current = new Set(
      Object.keys(records).filter((id) => {
        const r = records[id];
        return (
          r.status === 1 && r.pendingAt != null && r.pendingAt + grace > tick
        );
      }),
    );
    if (uid && crossed && settled) {
      setReward(Math.floor(rows.length / 5) * 5);
      launch();
    }
  }, [rows, uid]);
  useEffect(() => {
    if (!active || !data.length) return;
    const api = mountJourney(
      root.current!,
      pop.current!,
      data,
      rows,
      collect,
      !uid,
      location.hash === "#trial",
    );
    mounted.current = api;
    return () => {
      api.destroy();
      mounted.current = null;
    };
  }, [active, data, uid]);
  useEffect(() => {
    mounted.current?.update(rows);
  }, [rows]);
  useEffect(() => {
    if (active && reward && mounted.current) {
      mounted.current.reward(reward);
      setReward(0);
    }
  }, [active, reward, data]);
  if (!active) return null;
  return (
    <>
      <div id="journey" ref={root}>
        {!data.length && "正在載入旅程…"}
      </div>
      <dialog id="jPop" aria-labelledby="jTitle" ref={pop} />
    </>
  );
}
