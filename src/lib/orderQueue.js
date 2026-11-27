// Offline order queue on the salesman's phone.
//
// Every order gets a random clientRef when it is created. We try to send it
// at once; if there is no network it is saved in the phone's localStorage
// and sent later (when the network comes back, every 30 seconds, and every
// time the app opens). The server keeps one order per clientRef, so sending
// the same order twice never makes a duplicate.
//
// `storage` and `fetchFn` are passed in so the logic can be unit tested.

export const QUEUE_EVENT = "ota-order-queue-changed";

function key(userId) {
  return `ota-order-queue-${userId}`;
}

export function loadQueue(storage, userId) {
  try {
    const parsed = JSON.parse(storage.getItem(key(userId)) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQueue(storage, userId, queue) {
  storage.setItem(key(userId), JSON.stringify(queue));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(QUEUE_EVENT));
}

export function enqueue(storage, userId, order) {
  const queue = loadQueue(storage, userId).filter((o) => o.clientRef !== order.clientRef);
  saveQueue(storage, userId, [...queue, { ...order, sentOffline: true, error: null }]);
}

// Sends one order. Returns:
//   { status: "sent", order }        saved on the server (or already was)
//   { status: "rejected", error }    the server refused it (wrong data): do not retry
//   { status: "offline" }            no network / server down: keep and retry later
//   { status: "signedOut" }          session expired: keep, ask to sign in
export async function sendOrder(fetchFn, payload) {
  let res;
  try {
    res = await fetchFn("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    return { status: "offline" };
  }
  if (res.status === 401) return { status: "signedOut" };
  let body = {};
  try {
    body = await res.json();
  } catch {
    // not JSON (e.g. a proxy error page)
  }
  if (res.ok) return { status: "sent", order: body.order };
  if (res.status === 422 || res.status === 403 || res.status === 400) {
    return { status: "rejected", error: body.error ?? "Order refused", fieldErrors: body.fieldErrors };
  }
  return { status: "offline" }; // 5xx: server trouble, try again later
}

// Tries to send every queued order. Sent ones leave the queue; refused ones
// stay with their error so the salesman can see and fix them.
export async function flushQueue(storage, userId, fetchFn) {
  const queue = loadQueue(storage, userId);
  const remaining = [];
  const sent = [];
  for (const order of queue) {
    const result = await sendOrder(fetchFn, order);
    if (result.status === "sent") sent.push(result.order);
    else if (result.status === "rejected") remaining.push({ ...order, error: result.error });
    else remaining.push(order);
  }
  if (sent.length || remaining.length !== queue.length || remaining.some((o, i) => o.error !== queue[i]?.error)) {
    saveQueue(storage, userId, remaining);
  }
  return { sent, remaining };
}

export function newClientRef() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
