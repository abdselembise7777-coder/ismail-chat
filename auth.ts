import "server-only";
import { and, desc, eq, gt, inArray, isNull, lt, ne } from "drizzle-orm";
import { headers } from "next/headers";
import type { NextRequest } from "next/server";
import { cache } from "react";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { RETURNING_COOKIE, SESSION_COOKIE, SESSION_HEADER } from "@/lib/session-cookie";
import type { CurrentUser } from "@/lib/types";
import { ApiError } from "./errors";
import { hashToken, newToken } from "./token";

const DAY = 24 * 60 * 60 * 1000;
// 400 days is the longest a browser agrees to keep a cookie. Every visit starts the count again, for the
// cookie and for the database row, so people who keep using the app are never asked to sign in again.
const SESSION_LIFETIME = 400 * DAY;

/**
 * Every session the browser sent. There can be two cookies: after signing in inside another site's frame,
 * one copy belongs to that frame and the other to the app's own tab. Pages that are refused cookies send
 * a header instead.
 */
async function sentTokens(): Promise<string[]> {
  const request = await headers();
  const prefix = `${SESSION_COOKIE}=`;
  const cookies = (request.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(prefix) && part.length > prefix.length)
    .map((part) => part.slice(prefix.length));
  const authorization = request.get("authorization") ?? "";
  const bearer = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7) : "";
  return [...new Set([bearer, request.get(SESSION_HEADER) ?? "", ...cookies])].filter(Boolean).slice(0, 5);
}

/** The newest valid session among those sent, so a stale copy can never hide a good one. */
const readSession = cache(async () => {
  const tokens = new Map((await sentTokens()).map((token) => [hashToken(token), token]));
  if (tokens.size === 0) return null;
  const [row] = await db
    .select({
      tokenHash: sessions.tokenHash,
      startedInFrame: sessions.startedInFrame,
      user: { id: users.id, name: users.name, email: users.email, about: users.about },
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        inArray(sessions.tokenHash, [...tokens.keys()]),
        gt(sessions.expiresAt, new Date()),
        isNull(users.deletedAt),
      ),
    )
    .orderBy(desc(sessions.createdAt))
    .limit(1);
  const token = row && tokens.get(row.tokenHash);
  return token ? { ...row, token } : null;
});

/** The signed-in person, or null. For pages, which decide themselves where to send visitors. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await readSession())?.user ?? null;
}

function unauthenticated(): ApiError {
  return new ApiError(401, "UNAUTHENTICATED", "انتهت جلستك. سجّل الدخول للمتابعة.");
}

/** The signed-in person for an API call. Anything else is refused. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthenticated();
  return user;
}

export async function createSession(userId: string, startedInFrame: boolean): Promise<string> {
  const token = newToken();
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({
    tokenHash: hashToken(token),
    userId,
    startedInFrame,
    expiresAt: new Date(Date.now() + SESSION_LIFETIME),
  });
  return token;
}

/** Starts the count again for the session in use, and returns what is needed to renew its cookie. */
export async function renewSession(): Promise<{ token: string; startedInFrame: boolean }> {
  const session = await readSession();
  if (!session) throw unauthenticated();
  await db
    .update(sessions)
    .set({ expiresAt: new Date(Date.now() + SESSION_LIFETIME) })
    .where(eq(sessions.tokenHash, session.tokenHash));
  return { token: session.token, startedInFrame: session.startedInFrame };
}

export async function endCurrentSession(): Promise<void> {
  const hashes = (await sentTokens()).map(hashToken);
  if (hashes.length > 0) await db.delete(sessions).where(inArray(sessions.tokenHash, hashes));
}

export async function endOtherSessions(userId: string): Promise<void> {
  const current = await readSession();
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, current?.tokenHash ?? "")));
}

function isHttps(request: NextRequest): boolean {
  return (
    request.headers.get("origin")?.startsWith("https://") === true ||
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https" ||
    request.nextUrl.protocol === "https:"
  );
}

type CookieOptions = { maxAge: number; isHttps: boolean; isEmbedded: boolean };

function cookieCopies(name: string, value: string, { maxAge, isHttps, isEmbedded }: CookieOptions): string[] {
  const cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly`;
  if (!isHttps) return [`${cookie}; SameSite=Lax`];
  if (!isEmbedded) return [`${cookie}; Secure; SameSite=Lax`];
  // Another site's frame only keeps SameSite=None cookies. The first copy is shared with the app's own
  // tab, so opening it there finds the same session. Browsers that isolate frames refuse that copy and
  // keep the second one, which works inside the frame alone.
  return [`${cookie}; Secure; SameSite=None`, `${cookie}; Secure; SameSite=None; Partitioned`];
}

export function attachSession(response: Response, request: NextRequest, token: string, isEmbedded: boolean) {
  const options = { maxAge: SESSION_LIFETIME / 1000, isHttps: isHttps(request), isEmbedded };
  for (const cookie of [
    ...cookieCopies(SESSION_COOKIE, token, options),
    ...cookieCopies(RETURNING_COOKIE, "1", options),
  ]) {
    response.headers.append("Set-Cookie", cookie);
  }
  return response;
}

export function clearSession(response: Response, request: NextRequest) {
  // The embedded form covers every copy, wherever the person signed in.
  const options = { maxAge: 0, isHttps: isHttps(request), isEmbedded: true };
  for (const cookie of cookieCopies(SESSION_COOKIE, "", options)) response.headers.append("Set-Cookie", cookie);
  return response;
}
