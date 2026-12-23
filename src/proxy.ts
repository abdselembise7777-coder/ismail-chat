import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SESSION_HEADER } from "@/lib/session-cookie";

/**
 * Sends visitors without a session to the sign-in page and remembers where they were going.
 * This is only a shortcut: the app layout and every API route check the session in the database.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  // A session carried in the address, turned back into the header the rest of the app looks for.
  const fromAddress = request.nextUrl.searchParams.get("s");
  const headers = new Headers(request.headers);
  if (fromAddress) headers.set(SESSION_HEADER, fromAddress);
  const pass = () => NextResponse.next({ request: { headers } });

  // A frame that cannot store anything asks the browser's permission before each request. Answering with
  // a redirect here would make the browser refuse the request, so the preflight is answered directly.
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, X-Hudhud-Session, RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Next-Url, Next-Router-Scroll",
        "Access-Control-Max-Age": "86400",
      },
    });
  }
  if (isApi) return pass();
  if (
    request.cookies.has(SESSION_COOKIE) ||
    headers.has(SESSION_HEADER) ||
    headers.has("authorization")
  ) {
    return pass();
  }
  const signIn = request.nextUrl.clone();
  signIn.pathname = "/";
  signIn.search = "";
  signIn.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: ["/chats/:path*", "/contacts/:path*", "/profile/:path*", "/api/:path*"],
};
