import { db, bucket, publish, check, id, auth } from "./db";
import fs from "node:fs";
import { join } from "node:path";
const dir = process.argv[2] || "private";
const read = (n: string) =>
  JSON.parse(fs.readFileSync(join(dir, n + ".json"), "utf8"));
async function main() {
  check(
    process.env.GCLOUD_PROJECT &&
      ((process.env.FIRESTORE_EMULATOR_HOST &&
        process.env.FIREBASE_STORAGE_EMULATOR_HOST) ||
        process.env.CONFIRM_PROJECT === process.env.GCLOUD_PROJECT),
    "Confirm target project",
  );
  if (process.argv[2] === "admin") {
    check(
      !process.env.FIRESTORE_EMULATOR_HOST ||
        process.env.FIREBASE_AUTH_EMULATOR_HOST,
    );
    const uid = id(process.argv[3]);
    const u = await auth.getUser(uid);
    await auth.setCustomUserClaims(uid, { ...u.customClaims, admin: true });
    return;
  }
  const products = read("catalog"),
    refs = read("references"),
    ids = new Set(products.map((p: any) => id(p.id)));
  check(products.length === 1909 && ids.size === 1909 && refs.length === 125);
  for (const p of products) {
    check(ids.has(p.family) && p.name && p.source && p.tags.length);
    p.image =
      "catalog/img/" +
      (p.id.startsWith("v1-") ? p.id.slice(3) + ".png" : "p/" + p.id + ".webp");
    check(fs.statSync(join(dir, p.image.slice(12))).size > 0);
  }
  if (process.argv.includes("--validate")) {
    console.log("Validated", products.length, refs.length);
    return;
  }
  const queue = [...products];
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      while (queue.length) {
        const p = queue.pop();
        await bucket().upload(join(dir, p.image.slice(12)), {
          destination: p.image,
          resumable: false,
          metadata: { cacheControl: "public,max-age=86400" },
        });
      }
    }),
  );
  const hk = ["79de22fb", "fd7c84e6"],
    ky = ["21ad660d", "9b089d52", "6c963a21", "f58d7e3d"];
  const operations: any[] = [];
  for (const p of products) {
    operations.push(["products/" + p.id, { ...p, published: true }]);
    if (hk.includes(p.id) || ky.includes(p.id)) {
      const run = hk.includes(p.id);
      operations.push([
        "releases/" + p.id,
        {
          productId: p.id,
          published: true,
          date: run ? "2027-01-12T15:00:00+08:00" : "2019-03-16",
          method: run
            ? "香港站持票者線上預約，有數量限制。"
            : "日本 Pokémon Center 店舖販售",
          url: run
            ? "https://hk.portal-pokemon.com/30th/topics/20260603_01/"
            : "https://www.pokemon.co.jp/goods/2019/02/190222_p01.html",
        },
      ]);
    }
  }
  await bucket()
    .file("catalog/references.json")
    .save(JSON.stringify(refs), {
      contentType: "application/json",
      resumable: false,
    });
  for (const r of refs)
    operations.push([
      "productSources/" + id(r[3]),
      { source: r[0], title: r[1], url: r[2] },
    ]);
  for (const name of ["pikalibrary", "banpresto", "pokemonJP"])
    operations.push(["sources/" + name, { enabled: true }]);
  for (let i = 0; i < operations.length; i += 150) {
    const rows = operations.slice(i, i + 150);
    await db.runTransaction(async (t) => {
      const current = await t.getAll(...rows.map(([k]) => db.doc(k)));
      current.forEach((x, j) => {
        if (!x.exists) t.create(x.ref, rows[j][1]);
      });
    });
  }
  console.log(await publish());
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
