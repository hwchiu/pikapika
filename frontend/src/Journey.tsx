import { useEffect, useMemo, useRef, useState } from "react";
import type { Product, Row } from "./main";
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
  const rows = useMemo(
    () =>
      Object.entries(records)
        .filter(([, r]) => r.status === 1 || r.firstOwnedAt != null)
        .map(([id, r]) => ({ id, at: r.firstOwnedAt || 0 }))
        .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
        .map(({ id, at }) => ({
          id,
          date: at ? new Date(at).toLocaleDateString("sv-SE") : "",
        })),
    [records],
  );
  const prev = useRef(rows.length);
  useEffect(() => {
    const last = prev.current;
    prev.current = rows.length;
    if (uid && last + 1 === rows.length && rows.length % 5 === 0) {
      setReward(rows.length);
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
