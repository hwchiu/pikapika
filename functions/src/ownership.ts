// Shared by the authenticated callable and the owner-only Firestore client.
type Data = Record<string, any>;
type Store = {
  read: (path: string) => Promise<Data | undefined>;
  set: (path: string, data: Data) => void;
};
export const grace = 8000;
function requireState(value: unknown): asserts value {
  if (!value) throw Error("收藏已變更，請重新確認");
}
function key(value: unknown): string {
  requireState(
    typeof value === "string" && /^[a-zA-Z0-9][\w-]{0,100}$/.test(value),
  );
  return value;
}
export async function ownership(
  store: Store,
  d: Data,
  pin: boolean,
  now: number,
) {
  const pid = key(d.productId),
    eid = key(d.eventId),
    path = (pin ? "pinCollection/" : "collections/") + pid,
    event = "collectionEvents/" + eid;
  const replay = await store.read(event);
  if (replay) {
    requireState(replay.productId === pid && replay.pin === pin);
    return replay;
  }
  const row: Data = {
    status: 0,
    quantity: 0,
    like: false,
    ...(pin ? { notes: "", acquired: "" } : { productId: pid }),
    ...(await store.read(path)),
  };
  const before = row.quantity,
    status = row.status,
    revision = (row.revision ?? 0) + 1;
  requireState(
    d.revision === revision - 1 &&
      before === d.expected &&
      status === d.expectedStatus,
  );
  const action = d.action;
  let ids: string[] = [],
    delta = 0,
    previous: Data | undefined;
  if (action === "undo") {
    const previousId = key(d.undoId);
    previous = await store.read("collectionEvents/" + previousId);
    requireState(
      previous &&
        previous.action === "remove" &&
        previous.productId === pid &&
        previous.pin === pin &&
        previous.revision === row.revision &&
        previous.after === before &&
        previous.undoUntil >= now,
    );
    ids = previous.itemIds;
    delta = previous.before - before;
  } else if (action === "remove") {
    requireState(Number.isInteger(d.count) && d.count > 0 && d.count <= before);
    delta = -d.count;
    if (!pin) ids = d.itemIds.map(key);
  } else if (action === "collect" || action === "increase") {
    requireState(action === "collect" ? before === 0 : before > 0);
    delta = 1;
    if (!pin) ids = [eid];
  } else if (action === "restore" && !pin) {
    delta = 1;
    ids = [key(d.itemId)];
  } else throw Error("無效操作");
  requireState(
    pin
      ? before + delta <= 999
      : ids.length === Math.abs(delta) && ids.length === new Set(ids).size,
  );
  const docs = await Promise.all(
    ids.map((id) => store.read("items/" + key(id))),
  );
  docs.forEach((item, i) => {
    if (action === "collect" || action === "increase") requireState(!item);
    else {
      requireState(item && item.productId === pid);
      if (action === "remove")
        requireState(
          !item.archivedAt && (item.updatedAt ?? 0) === d.versions[i],
        );
      else
        requireState(
          item.archivedAt &&
            item.archiveOperationId ===
              (action === "undo" ? d.undoId : d.archiveId),
        );
    }
  });
  const quick =
    before > 0 && row.lastOwnedAt != null && now - row.lastOwnedAt < grace;
  if (!before) {
    row.previousStatus = status;
    row.lastOwnedAt = previous?.lastOwnedAt ?? now;
  }
  row.quantity = before + delta;
  row.status = row.quantity ? 1 : quick ? (row.previousStatus ?? 0) : 2;
  if (!row.quantity) row.lastRemovedAt = now;
  if (!pin && row.firstOwnedAt == null) {
    if (before && row.pendingAt == null) row.firstOwnedAt = 0;
    else if (row.pendingAt != null && now >= row.pendingAt + grace)
      row.firstOwnedAt = row.pendingAt;
    if (row.firstOwnedAt != null || !row.quantity) delete row.pendingAt;
    else row.pendingAt ??= now;
  }
  row.revision = revision;
  if (!pin) row.updatedAt = now;
  ids.forEach((id, i) => {
    const item: Data = { ...docs[i], productId: pid, updatedAt: now };
    if (action === "remove") {
      item.archivedAt = now;
      item.archiveOperationId = eid;
    } else {
      delete item.archivedAt;
      delete item.archiveOperationId;
    }
    store.set("items/" + id, item);
  });
  const change = {
    productId: pid,
    pin,
    action,
    before,
    after: row.quantity,
    nextStatus: row.status,
    itemIds: ids,
    previousStatus: status,
    lastOwnedAt: row.lastOwnedAt ?? 0,
    createdAt: now,
    undoUntil: now + grace,
    revision,
    undoOf: action === "undo" ? d.undoId : "",
  };
  store.set(path, row);
  store.set(event, change);
  return change;
}
