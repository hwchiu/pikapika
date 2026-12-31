import fs from "node:fs";
import path from "node:path";

const srcDir = path.resolve(process.argv[2] || "private");
const outDir = path.resolve(process.argv[3] || "frontend/public/catalog");

const products = JSON.parse(
  fs.readFileSync(path.join(srcDir, "catalog.json"), "utf8"),
);
const refs = JSON.parse(
  fs.readFileSync(path.join(srcDir, "references.json"), "utf8"),
);

const ids = new Set(products.map((p) => p.id));
if (products.length !== ids.size) throw new Error("Duplicate product IDs");

const hk = new Set(["79de22fb", "fd7c84e6"]);
const ky = new Set(["21ad660d", "9b089d52", "6c963a21", "f58d7e3d"]);
const releases = [];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, "index"), { recursive: true });
fs.mkdirSync(path.join(outDir, "img", "p"), { recursive: true });

for (const p of products) {
  if (!ids.has(p.family) || !p.name || !p.source || !p.tags?.length) {
    throw new Error(`Invalid product entry: ${p.id}`);
  }
  const rel = p.id.startsWith("v1-")
    ? `${p.id.slice(3)}.png`
    : `p/${p.id}.webp`;
  const from = path.join(srcDir, rel);
  const to = path.join(outDir, "img", rel);
  if (!fs.statSync(from).size) throw new Error(`Empty image: ${from}`);
  fs.copyFileSync(from, to);
  p.image = `catalog/img/${rel}`;
  p.published = true;

  if (hk.has(p.id) || ky.has(p.id)) {
    const isHk = hk.has(p.id);
    releases.push({
      productId: p.id,
      published: true,
      date: isHk ? "2027-01-12T15:00:00+08:00" : "2019-03-16",
      method: isHk
        ? "香港站持票者線上預約，有數量限制。"
        : "日本 Pokémon Center 店舖販售",
      url: isHk
        ? "https://hk.portal-pokemon.com/30th/topics/20260603_01/"
        : "https://www.pokemon.co.jp/goods/2019/02/190222_p01.html",
    });
  }
}

fs.writeFileSync(
  path.join(outDir, "index", "current.json"),
  JSON.stringify({ products, releases }),
);
fs.writeFileSync(path.join(outDir, "references.json"), JSON.stringify(refs));

console.log(
  `Prepared Spark catalog: ${products.length} products, ${releases.length} releases, ${refs.length} references -> ${outDir}`,
);
