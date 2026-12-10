import { NextResponse, type NextRequest } from "next/server";

/*
 * /api/* is rewritten to the backend (next.config.ts), and the rewrite passes the
 * client's X-Forwarded-For through untouched without adding the real client IP.
 * The backend trusts this hop, so unless a trusted load balancer / reverse proxy in
 * front of Next sets that header (BEHIND_PROXY=true), drop it: otherwise anyone
 * could pick the IP used for rate limits and click analytics.
 */
export function proxy(request: NextRequest) {
  if (process.env.BEHIND_PROXY === "true" || !request.headers.has("x-forwarded-for")) {
    return NextResponse.next();
  }
  const headers = new Headers(request.headers);
  headers.delete("x-forwarded-for");
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: "/api/:path*",
};
