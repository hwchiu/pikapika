const assert = require("node:assert/strict");
if (!process.env.FIRESTORE_EMULATOR_HOST) throw Error("Emulator only");
const { discover } = require("../functions/lib/discovery");
async function run() {
  const first = await discover("weekly-smoke");
  console.log(first);
  assert.equal(first.status, "complete");
  assert.equal((await discover("weekly-smoke")).skipped, true);
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
