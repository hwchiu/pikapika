import { load } from "cheerio";
import { db, check, publish } from "./db";
import { createHash, randomUUID } from "node:crypto";
type Entry = {
  key: string;
  name: string;
  url: string;
  barcode?: string;
  date?: string;
  sku?: string;
};
const hash = (s: string) =>
  createHash("sha256").update(s).digest("hex").slice(0, 24);
export const sources = ["pikalibrary", "banpresto", "pokemonJP"];
async function get(url: string) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  const html = await response.text();
  check(html.length < 10000000);
  return html;
}
export function parse(source: string, html: string): Entry[] {
  const rows: Entry[] = [];
  if (source === "pokemonJP") {
    const list = JSON.parse(html).results;
    check(list?.length, "Empty JP feed");
    for (const r of list)
      if (
        /ぬいぐるみ|マスコット|ピカチュウ/.test(r.title) &&
        /^https:\/\/www.pokemon.co.jp\/goods\//.test(r.full_uniq)
      )
        rows.push({ key: String(r.id), name: r.title, url: r.full_uniq });
  } else if (source === "banpresto") {
    const $ = load(html),
      list = $('a[href^="/item/"]');
    check(list.length, "Missing Banpresto list");
    list.each((_, el) => {
      const name = $(el).find(".products_name").text().trim(),
        key = $(el).attr("href")!.split("/")[2];
      if (/ピカチュウ/.test(name) && /ぬいぐるみ|マスコット/.test(name))
        rows.push({ key, name, url: "https://bsp-prize.jp/item/" + key + "/" });
    });
  } else {
    const $ = load(html);
    $('a[href^="/plush/"]').each((_, a) => {
      const key = $(a).attr("href")!.split("/")[2],
        name = $(a).find("img").attr("alt") || $(a).text();
      if (/^[a-f0-9]{8}$/.test(key) && name)
        rows.push({ key, name, url: "https://pikalibrary.com/plush/" + key });
    });
    check(rows.length, "Missing library list");
  }
  return rows;
}
export async function scan(source: string, year: number, monthly = false) {
  if (source === "banpresto")
    return parse(
      source,
      await get("https://bsp-prize.jp/character/CH00007165/"),
    );
  if (source === "pikalibrary") {
    const html = await get("https://pikalibrary.com/sitemap.xml");
    const known = new Set(
      (await db.collection("products").select().get()).docs.map((d) => d.id),
    );
    const ids = [
      ...new Set(
        Array.from(
          html.matchAll(
            /<loc>https:\/\/pikalibrary.com\/plush\/([a-f0-9]{8})<\/loc>/g,
          ),
          (m) => m[1],
        ),
      ),
    ];
    check(ids.length > 100, "Invalid sitemap");
    const rows: Entry[] = [];
    for (const key of ids)
      if (!known.has(key))
        rows.push({
          key,
          name: "PikaLibrary · " + key,
          url: "https://pikalibrary.com/plush/" + key,
        });
    return rows;
  }
  check(source === "pokemonJP");
  const result: Entry[] = [];
  const entries = parse(
    source,
    await get(
      "https://www.pokemon.co.jp/api/goods/index/?limit=60&page=1&pokecen=0",
    ),
  );
  for (const e of entries.slice(0, monthly ? 24 : 14)) {
    const $ = load(await get(e.url));
    const found = new Set<string>();
    $("tr,li,p,td").each((_, n) => {
      const copy = $(n).clone();
      copy.find("br").replaceWith("\n");
      for (let line of copy.text().split("\n")) {
        line = line.trim().replace(/\s+/g, " ");
        if (
          line.length < 170 &&
          /ピカチュウ/.test(line) &&
          /ぬいぐるみ|マスコット/.test(line)
        )
          found.add(line);
      }
    });
    for (const name of found) {
      const sku = name.match(/\b(45\d{11}|49\d{11})\b/)?.[1];
      result.push({
        ...e,
        key: e.key + "-" + hash(name),
        name,
        ...(sku ? { sku, barcode: sku } : {}),
      });
    }
    if (
      !found.size &&
      /ピカチュウ/.test(e.name) &&
      /ぬいぐるみ|マスコット/.test(e.name)
    )
      result.push(e);
  }
  return result;
}
export async function ingest(source: string, entries: Entry[]) {
  let queued = 0,
    added = 0;
  const existing = new Set(
    (
      await db
        .collection("products")
        .select("name", "original", "title", "barcode")
        .get()
    ).docs.flatMap((x) => [
      x.id,
      x.get("original"),
      x.get("title"),
      x.get("name"),
      ...(x.get("barcode") || []),
    ]),
  );
  for (const e of entries) {
    if (
      existing.has(e.key) ||
      existing.has(e.name) ||
      (e.barcode && existing.has(e.barcode))
    )
      continue;
    const key = hash(source + ":" + e.key),
      ref = db.doc("candidates/" + key);
    if ((await ref.get()).exists) continue;
    let name = e.name;
    if (
      source === "pikalibrary" &&
      name.startsWith("PikaLibrary · ") &&
      queued < 15
    ) {
      try {
        name =
          load(await get(e.url))("h1")
            .first()
            .text()
            .trim() || name;
      } catch {}
    }
    const auto =
      source === "pokemonJP" &&
      !!e.sku &&
      /^(45|49)\d{11}$/.test(e.sku) &&
      [...e.sku].reduce((s, c, i) => s + Number(c) * (i % 2 ? 3 : 1), 0) %
        10 ===
        0 &&
      e.sku === e.barcode &&
      /^https:\/\/www.pokemon.co.jp\/goods\//.test(e.url) &&
      /ピカチュウ/.test(name) &&
      /ぬいぐるみ|マスコット/.test(name) &&
      name.length < 100 &&
      !/[＆～]/.test(name);
    const doc = {
      ...e,
      name,
      source,
      createdAt: Date.now(),
      status: auto ? "published" : "pending",
    };
    await db.runTransaction(async (t) => {
      if ((await t.get(ref)).exists) return;
      t.create(ref, doc);
      if (auto) t.create(db.doc("products/" + key), product(key, doc));
    });
    if (auto) {
      added++;
      existing.add(e.barcode!);
    } else queued++;
  }
  return { queued, added };
}
export function product(key: string, e: any) {
  return {
    id: key,
    name: e.name,
    title: e.name,
    original: e.name,
    country: e.source === "pikalibrary" ? "待確認" : "日本",
    brand: e.source === "banpresto" ? "Banpresto" : "待確認",
    family: key,
    year: e.date ? Number(e.date.slice(0, 4)) : null,
    date: e.date || "TBA",
    size: /マスコット|Keychain/i.test(e.name) ? "吊飾" : "其他",
    tags: ["皮卡丘", e.source],
    barcode: e.barcode ? [e.barcode] : [],
    source: e.url,
    published: true,
    image: e.image || "",
  };
}
export async function discover(runId: string, only?: string) {
  const run = db.doc("discoveryRuns/" + hash(runId)),
    lock = db.doc("internal/discovery"),
    token = randomUUID(),
    now = Date.now();
  const ok = await db.runTransaction(async (t) => {
    const [r, l] = await t.getAll(run, lock);
    if (r.get("status") === "complete" || l.get("expires") > now) return false;
    t.set(lock, { token, expires: now + 550000 });
    t.set(run, { startedAt: now, status: "running" });
    return true;
  });
  if (!ok) return { skipped: true };
  const stats: Record<string, any> = {};
  try {
    for (const s of sources) {
      if (only && only !== s) continue;
      if ((await db.doc("sources/" + s).get()).get("enabled") === false)
        continue;
      try {
        const rows = await scan(
          s,
          new Date().getUTCFullYear(),
          new Date().getUTCDate() <= 7,
        );
        stats[s] = { scanned: rows.length, ...(await ingest(s, rows)) };
      } catch (err) {
        stats[s] = { error: String(err).slice(0, 180) };
        console.error(s, stats[s]);
      }
    }
    await publish();
    const status = Object.values(stats).some((x) => x.error)
      ? "partial"
      : "complete";
    await run.update({ stats, status, finishedAt: Date.now() });
    return { stats, status };
  } catch (e) {
    await run.update({ status: "failed" });
    throw e;
  } finally {
    await db.runTransaction(async (t) => {
      if ((await t.get(lock)).get("token") === token) t.delete(lock);
    });
  }
}
