const { test } = require("node:test");
const assert = require("node:assert/strict");
const { bookRows, seedBooks } = require("../functions/lib/bookCatalog");
const { db } = require("../functions/lib/db");
test("dual book manifests import without overwriting existing records", async () => {
  assert.ok(process.env.FIRESTORE_EMULATOR_HOST);
  const rows = bookRows(process.cwd());
  assert.equal(rows.size, 73);
  const pins = [...rows]
    .filter(([k]) => k.startsWith("centerPins/"))
    .map(([, v]) => v);
  assert.equal(pins.length, 47);
  assert.equal(new Set(pins.map((p) => p.branchId)).size, 22);
  assert.equal(pins.filter((p) => p.core).length, 44);
  assert.equal(pins.filter((p) => p.kind === "logo_pin").length, 38);
  assert.equal(pins.filter((p) => p.officialProduct).length, 10);
  assert.equal(
    pins.find((p) => p.branchId === "jp-hiroshima").photoUrls.length,
    2,
  );
  assert.ok(pins.every((p) => p.imageUrl && rows.has("centers/" + p.branchId)));
  const ref = db.doc("centerPins/jp-tokyo-dx-logo-20180314");
  await ref.set({ published: false, editorNote: "preserve" });
  await seedBooks(process.cwd());
  assert.equal((await seedBooks(process.cwd())).created, 0);
  assert.deepEqual((await ref.get()).data(), {
    published: false,
    editorNote: "preserve",
  });
  assert.equal(
    (await db.doc("centers/jp-kanazawa").get()).get("branchZh"),
    "金澤",
  );
  assert.equal(
    (await db.doc("plushSets/kyoto-tea").get()).get("members").length,
    4,
  );
});
