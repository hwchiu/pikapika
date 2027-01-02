const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  { ownership, grace } = require("../functions/lib/ownership");
function book(pin = false) {
  const records = new Map(),
    store = {
      read: async (k) => structuredClone(records.get(k)),
      set: (k, v) => records.set(k, structuredClone(v)),
    };
  const path = pin ? "pinCollection/tw-test" : "collections/tw-test";
  const current = () => records.get(path) || { status: 0, quantity: 0 },
    command = (action, eventId, extra = {}) => ({
      productId: "tw-test",
      action,
      eventId,
      expected: current().quantity,
      expectedStatus: current().status,
      revision: current().revision || 0,
      ...extra,
    });
  const run = (d, now) => ownership(store, d, pin, now);
  return { records, current, command, run, path };
}
test("first encounter grace, stale operations, retries and independent wish", async () => {
  const { current, run, command, records, path } = book();
  const add = command("collect", "item");
  await run(add, 100);
  await run(add, 101);
  assert.equal(current().quantity, 1);
  const cancel = command("remove", "cancel", {
    itemIds: ["item"],
    count: 1,
    versions: [100],
  });
  await run(cancel, 105);
  assert.equal(current().status, 0);
  assert.equal(current().pendingAt, undefined);
  assert.equal(current().firstOwnedAt, undefined);
  records.get(path).like = true;
  await run(command("undo", "undo", { undoId: "cancel" }), 110);
  assert.equal(current().like, true);
  assert.equal(current().quantity, 1);
  await assert.rejects(run({ ...cancel, eventId: "stale" }, 115));
  const late = command("remove", "late", {
    itemIds: ["item"],
    count: 1,
    versions: [110],
  });
  await run(late, 111 + grace);
  assert.equal(current().status, 2);
  assert.equal(current().firstOwnedAt, 110);
  await assert.rejects(
    run(command("undo", "expired", { undoId: "late" }), 120 + 2 * grace),
  );
  await run(
    command("restore", "again", { itemId: "item", archiveId: "late" }),
    121 + 2 * grace,
  );
  assert.equal(current().firstOwnedAt, 110);
});
test("bulk archive validates each version before writes and restores exact copies", async () => {
  const { run, command, records, current } = book();
  await run(command("collect", "first"), 1);
  await run(command("increase", "second"), 2);
  Object.assign(records.get("items/second"), {
    notes: "present",
    photo: "memory",
    updatedAt: 3,
  });
  const d = command("remove", "both", {
    itemIds: ["first", "second"],
    count: 2,
    versions: [1, 2],
  });
  await assert.rejects(run(d, 4));
  assert.equal(records.get("items/first").archivedAt, undefined);
  await run({ ...d, versions: [1, 3] }, 5);
  assert.equal(current().quantity, 0);
  await run(command("undo", "undo", { undoId: "both" }), 6);
  assert.equal(current().quantity, 2);
  assert.equal(records.get("items/second").photo, "memory");
  assert.equal(records.get("items/second").notes, "present");
});
test("pin restores count, notes and previous missing state", async () => {
  const { current, run, command, records, path } = book(true);
  records.set(path, { status: 2, quantity: 0, notes: "gift" });
  await run(command("collect", "one"), 1);
  await run(command("increase", "two"), 2);
  await run(command("remove", "all", { count: 2 }), 3);
  assert.equal(current().status, 2);
  await run(command("undo", "undo", { undoId: "all" }), 4);
  assert.equal(current().quantity, 2);
  assert.equal(current().notes, "gift");
});
