// Runs before every page request. It only does a quick, optimistic check
// of the session cookie and redirects. The real permission check happens
// again in each section layout with requireRole(), as the Next.js docs advise.
import { NextResponse } from "next/server";
import { SESSION_COOKIE, decryptSession } from "@/lib/session";
import { ROLE_HOME, canAccess, sectionFor } from "@/lib/roles";

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);

  // Logged-in users do not need the login page.
  if (pathname === "/login") {
    if (session) return NextResponse.redirect(new URL(ROLE_HOME[session.role], request.url));
    return NextResponse.next();
  }

  if (sectionFor(pathname)) {
    if (!session) return NextResponse.redirect(new URL("/login", request.url));
    if (!canAccess(session.role, pathname)) {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role], request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  // Skip static files and Next.js internals.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:png|svg|ico|webmanifest)$).*)"],
};
