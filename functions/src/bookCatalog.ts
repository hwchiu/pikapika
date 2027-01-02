import { db, id, check } from "./db";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// Version-controlled manifests are shared by the two hosting builds.
// Materialize the same rows for server-side queries without touching user data.
export function bookRows(root: string) {
  const read = (name: string) =>
    JSON.parse(
      readFileSync(join(root, "frontend", "src", name + ".json"), "utf8"),
    );
  const rows = new Map<string, Record<string, unknown>>();
  for (const p of read("pins")) {
    const key = "centerPins/" + id(p.id);
    check(
      !rows.has(key) &&
        ["logo_pin", "event_pin", "costume_set", "popup_pin"].includes(
          p.kind,
        ) &&
        ["jp", "sg", "tw", "th", "gb", "us"].includes(
          p.country.toLowerCase(),
        ) &&
        p.branchId.startsWith(p.country.toLowerCase() + "-") &&
        p.published === true &&
        p.id.startsWith(p.branchId + "-"),
    );
    const source = new URL(p.sourceUrl);
    check(
      source.protocol === "https:" &&
        p.branchZh &&
        p.nameZh &&
        p.motif &&
        Number.isInteger(p.year),
    );
    check(
      p.officialProduct
        ? source.hostname === "www.pokemon.co.jp" &&
            p.sourceUrl === p.officialProduct &&
            p.nameJa
        : source.hostname === "pokemonpin.com" && p.scopeAtLaunch === "unknown",
    );
    check(p.releaseDate === null || p.releaseDate.startsWith(p.year + "-"));
    check(
      p.photoUrls.length > 0 &&
        p.photoUrls.every(
          (u: string) =>
            u.startsWith("https://pokemonpin.com/wp-content/uploads/") &&
            new URL(u).hostname === "pokemonpin.com",
        ),
    );
    check(
      p.photoUrls.includes(p.imageUrl) ||
        (p.imageUrl === "/pins/" + p.branchId + ".jpg" &&
          existsSync(join(root, "frontend/public", p.imageUrl))),
    );
    rows.set(key, p);
    const { branchId, branchZh, branchJa, country, prefectureZh } = p;
    rows.set("centers/" + id(branchId), {
      branchId,
      branchZh,
      branchJa,
      country,
      prefectureZh,
    });
  }
  for (const s of read("plushSets")) {
    const key = "plushSets/" + id(s.id);
    check(
      !rows.has(key) &&
        s.members.length > 0 &&
        s.members.length === new Set(s.members).size,
    );
    s.members.forEach((x: string) => id(x));
    rows.set(key, { ...s, scope: "selection" });
  }
  return rows;
}
export async function seedBooks(root: string) {
  const rows = bookRows(root);
  return db.runTransaction(async (tx) => {
    const docs = await tx.getAll(...[...rows.keys()].map((k) => db.doc(k)));
    const missing = docs.filter((x) => !x.exists);
    for (const snap of missing) tx.create(snap.ref, rows.get(snap.ref.path)!);
    return { created: missing.length, retained: docs.length - missing.length };
  });
}
if (require.main === module) {
  const root = process.cwd();
  if (process.argv.includes("--validate"))
    console.log("Validated", bookRows(root).size, "records");
  else {
    check(
      process.env.GCLOUD_PROJECT &&
        (process.env.FIRESTORE_EMULATOR_HOST ||
          process.env.CONFIRM_PROJECT === process.env.GCLOUD_PROJECT),
      "Confirm target project",
    );
    seedBooks(root)
      .then(console.log)
      .catch((e) => {
        console.error(e);
        process.exitCode = 1;
      });
  }
}
