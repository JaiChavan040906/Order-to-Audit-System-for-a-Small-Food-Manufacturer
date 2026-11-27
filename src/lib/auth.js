// Server-side helpers for reading the logged-in user.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, decryptSession } from "@/lib/session";
import { ROLE_HOME } from "@/lib/roles";

export async function getSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return decryptSession(token);
}

// Use at the top of every protected layout/page and server action.
// Sends the user to /login if not signed in, or to their own home page
// if their role is not allowed here.
export async function requireRole(allowedRoles) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!allowedRoles.includes(session.role)) redirect(ROLE_HOME[session.role]);
  return session;
}
