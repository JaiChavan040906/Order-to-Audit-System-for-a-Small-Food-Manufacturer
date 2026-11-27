import { describe, expect, it } from "vitest";
import { enqueue, flushQueue, loadQueue, sendOrder } from "@/lib/orderQueue";

function memoryStorage() {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
}

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe("sending an order", () => {
  it("reports offline when the network fails, so the order is kept", async () => {
    const result = await sendOrder(async () => { throw new TypeError("Failed to fetch"); }, {});
    expect(result.status).toBe("offline");
  });

  it("treats a 422 as refused (do not retry) and a 503 as offline (retry)", async () => {
    expect((await sendOrder(async () => json(422, { error: "Choose one of your customers" }), {})).status).toBe("rejected");
    expect((await sendOrder(async () => json(503, {}), {})).status).toBe("offline");
    expect((await sendOrder(async () => json(401, {}), {})).status).toBe("signedOut");
  });
});

describe("offline queue", () => {
  it("keeps orders while offline and sends them when the network returns", async () => {
    const storage = memoryStorage();
    enqueue(storage, 7, { clientRef: "order-aaaa-1", customerId: 1, lines: [] });
    enqueue(storage, 7, { clientRef: "order-bbbb-2", customerId: 1, lines: [] });
    expect(loadQueue(storage, 7)).toHaveLength(2);

    // Still offline: nothing is lost.
    await flushQueue(storage, 7, async () => { throw new TypeError("offline"); });
    expect(loadQueue(storage, 7)).toHaveLength(2);

    // Back online: both go, queue empties.
    const sentRefs = [];
    const { sent } = await flushQueue(storage, 7, async (_url, init) => {
      const body = JSON.parse(init.body);
      sentRefs.push(body.clientRef);
      return json(201, { order: { number: `SO-${body.clientRef}` } });
    });
    expect(sent).toHaveLength(2);
    expect(sentRefs).toEqual(["order-aaaa-1", "order-bbbb-2"]);
    expect(loadQueue(storage, 7)).toHaveLength(0);
  });

  it("marks queued orders as sent offline", () => {
    const storage = memoryStorage();
    enqueue(storage, 1, { clientRef: "order-cccc-3" });
    expect(loadQueue(storage, 1)[0].sentOffline).toBe(true);
  });

  it("does not queue the same order twice", () => {
    const storage = memoryStorage();
    enqueue(storage, 1, { clientRef: "order-dddd-4", notes: "first" });
    enqueue(storage, 1, { clientRef: "order-dddd-4", notes: "again" });
    expect(loadQueue(storage, 1)).toHaveLength(1);
  });

  it("keeps a refused order with its error instead of retrying it forever", async () => {
    const storage = memoryStorage();
    enqueue(storage, 1, { clientRef: "order-eeee-5" });
    const { remaining } = await flushQueue(storage, 1, async () => json(422, { error: "Unknown product" }));
    expect(remaining[0].error).toBe("Unknown product");
    expect(loadQueue(storage, 1)[0].error).toBe("Unknown product");
  });

  it("keeps each salesman's queue separate", () => {
    const storage = memoryStorage();
    enqueue(storage, 1, { clientRef: "order-ffff-6" });
    expect(loadQueue(storage, 2)).toHaveLength(0);
  });
});
