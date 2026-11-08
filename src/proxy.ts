import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

/**
 * Cheap routing gate: checks that a session cookie exists. Every page and API route verifies the
 * session properly, so a forged cookie gets nothing.
 */
export function proxy(req: NextRequest) {
  const signedIn = SESSION_COOKIES.some((name) => req.cookies.has(name));
  if (!signedIn) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/profiles/:path*",
    "/builder/:path*",
    "/match/:path*",
    "/resumes/:path*",
    "/openings/:path*",
    "/tracker/:path*",
    "/compare/:path*",
    "/settings/:path*",
  ],
};
