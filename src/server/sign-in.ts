import "server-only";
import type { NextRequest } from "next/server";
import { attachSession, createSession } from "./auth";
import { json } from "./route";

/** Starts a session and gives it to the browser as a cookie, or as a token when the page asked for one. */
export async function answerWithSession(
  request: NextRequest,
  userId: string,
  input: Record<string, unknown>,
  status = 200,
): Promise<Response> {
  const isEmbedded = input.embedded === true;
  const token = await createSession(userId, isEmbedded);
  // Asked for only after the browser refused the cookie. See lib/session-token.ts.
  if (input.asToken === true) return json({ token }, { status });
  return attachSession(json({ ok: true }, { status }), request, token, isEmbedded);
}
