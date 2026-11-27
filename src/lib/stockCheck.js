// Can finished-goods stock cover an order? Pure, so it is unit tested.
//
// AVAILABLE = on hand - reserved, where "reserved" is stock already promised
// to other orders that are approved or invoiced but not yet dispatched.
// Without this, two orders could both be approved against the same packets.

export function stockCheck({ onHand, reserved, requested }) {
  const available = Math.max(0, onHand - reserved);
  const shortage = Math.max(0, requested - available);
  return { onHand, reserved, available, requested, shortage, covered: shortage === 0 };
}

// Batches of the recipe needed to make up a shortage (whole batches).
// 32 short with 200 packets per batch -> 1 batch.
export function batchesToCover(shortage, batchOutputQty) {
  if (shortage <= 0) return 0;
  return Math.ceil(shortage / batchOutputQty);
}
