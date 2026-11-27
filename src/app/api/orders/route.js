// POST /api/orders: the salesman's phone sends an order here, either straight
// away or later from its offline queue. Safe to call twice with the same
// clientRef: the order is created once.
import { getSession } from "@/lib/auth";
import { createOrder, OrderError } from "@/lib/orders";

export async function POST(request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (session.role !== "SALESMAN") return Response.json({ error: "Only salesmen place orders." }, { status: 403 });

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid order" }, { status: 400 });
  }

  try {
    const { order, duplicate } = await createOrder(session, payload);
    return Response.json(
      { ok: true, duplicate, order: { id: order.id, number: order.number, status: order.status, totalPaisa: order.totalPaisa } },
      { status: duplicate ? 200 : 201 }
    );
  } catch (e) {
    // 422 = the order itself is wrong; the phone must not keep retrying it.
    if (e instanceof OrderError) {
      return Response.json({ error: e.message, fieldErrors: e.fieldErrors ?? {} }, { status: 422 });
    }
    throw e;
  }
}
