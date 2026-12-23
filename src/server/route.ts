import "server-only";
import type { NextRequest } from "next/server";
import type { CurrentUser } from "@/lib/types";
import { SESSION_COOKIE, SESSION_HEADER } from "@/lib/session-cookie";
import { requireUser } from "./auth";
import { ApiError, toApiError } from "./errors";

const MAX_BODY_LENGTH = 32_000;

type Input<Params> = { request: NextRequest; params: Params };
type Context<Params> = { params: Promise<Params> };

/**
 * Refuses writes that another website makes the browser send on the person's behalf.
 * A frame that cannot store anything has an opaque origin ("null"). It proves itself with the session
 * header, which no other site can set. A request that carries the cookie but comes from nowhere we know
 * is refused, because that is what a forged request looks like. One that carries nothing can only be
 * refused by the session check itself, so it is let through to it.
 */
function assertSameOrigin(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  const isOpaqueOrigin = origin === "null";
  const hasSessionHeader = request.headers.has(SESSION_HEADER) || request.headers.has("authorization");
  const fromOpaqueOrigin = isOpaqueOrigin && (hasSessionHeader || !request.cookies.has(SESSION_COOKIE));
  // The browser sets Sec-Fetch-Site itself, so it stays right even when a proxy rewrites the host.
  const allowed = site
    ? site === "same-origin" || site === "none" || fromOpaqueOrigin
    : !origin ||
      fromOpaqueOrigin ||
      URL.parse(origin)?.host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  if (!allowed) throw new ApiError(403, "CROSS_SITE", "رُفض الطلب لأنه لم يصدر من التطبيق نفسه.");
}

/** Wraps a handler that anyone may call, and turns every failure into a readable JSON error. */
export function publicRoute<Params = object>(handler: (input: Input<Params>) => Promise<Response>) {
  return async (request: NextRequest, context: Context<Params>): Promise<Response> => {
    try {
      assertSameOrigin(request);
      return await handler({ request, params: await context.params });
    } catch (cause) {
      const error = toApiError(cause);
      if (error.status >= 500) {
        console.error(`[api] ${request.method} ${request.nextUrl.pathname} -> ${error.code}`, cause);
      }
      return json(
        { error: { code: error.code, message: error.message, ...error.details } },
        { status: error.status },
      );
    }
  };
}

/** Wraps a handler that needs a signed-in person, and hands that person to it. */
export function userRoute<Params = object>(
  handler: (input: Input<Params> & { user: CurrentUser }) => Promise<Response>,
) {
  return publicRoute<Params>(async (input) => handler({ ...input, user: await requireUser() }));
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  const response = Response.json(data, init);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    throw new ApiError(415, "BAD_CONTENT_TYPE", "صيغة الطلب غير مدعومة.");
  }
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) throw new ApiError(413, "TOO_LARGE", "حجم الطلب أكبر من المسموح.");
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) return { ...value };
  } catch {
    // Falls through to the same answer as any other malformed body.
  }
  throw new ApiError(400, "BAD_JSON", "بيانات الطلب غير صالحة.");
}

/** PostgreSQL text cannot hold NUL characters, so they are removed on the way in. */
export function asText(value: unknown): string {
  return typeof value === "string" ? value.replaceAll("\u0000", "") : "";
}

/** Throws with one message per invalid field. */
export function assertValid(checks: Record<string, string | null>) {
  const fields: Record<string, string> = {};
  for (const [name, message] of Object.entries(checks)) if (message) fields[name] = message;
  const [first] = Object.values(fields);
  if (first) throw new ApiError(422, "INVALID_INPUT", first, { fields });
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
