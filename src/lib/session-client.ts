import { api, expectSessionToEnd, RequestError } from "./api-client";
import { dropSessionToken, hasSessionToken, keepSessionToken } from "./session-token";
import type { CurrentUser } from "./types";
import { normalizeEmail } from "./validation";

/** True while the app is shown inside another site's page, such as a preview. */
function isEmbedded(): boolean {
  return window.self !== window.top;
}

/** Asks the server, because a page cannot see for itself whether the browser kept the session cookie. */
async function signedInEmail(): Promise<string | null> {
  const { user } = await api<{ user: CurrentUser | null }>("/api/auth/session");
  return user?.email ?? null;
}

/** Registers or signs in, and only returns once this page can really use the session. */
export async function startSession(
  path: "/api/auth/register" | "/api/auth/login",
  credentials: { name: string; email: string; password: string },
): Promise<void> {
  const email = normalizeEmail(credentials.email);
  const body = { ...credentials, embedded: isEmbedded() };
  dropSessionToken();
  await api(path, { method: "POST", body });
  if ((await signedInEmail()) === email) return;

  // The browser refused the cookie, as some do inside another site's frame. Keep the session here instead.
  const { token } = await api<{ token: string }>("/api/auth/login", {
    method: "POST",
    body: { ...body, asToken: true },
  });
  if (typeof token !== "string" || token.length === 0) {
    throw new RequestError(500, "NO_TOKEN", "لم يرجع الخادم رمز الجلسة. أعد المحاولة.");
  }
  keepSessionToken(token);
  if ((await signedInEmail()) === email) return;
  dropSessionToken();
  throw new RequestError(403, "SESSION_NOT_STORED", "تعذّر حفظ جلستك في هذا المتصفح. حدّث الصفحة ثم أعد المحاولة.");
}

/** Picks up a session this page kept on an earlier visit. */
export async function resumeSession(): Promise<boolean> {
  if (!hasSessionToken()) return false;
  if (await signedInEmail()) return true;
  dropSessionToken();
  return false;
}

/** Moves the end of the session forward. Called once per visit, so regular use never runs into it. */
export function keepSignedIn() {
  api("/api/auth/refresh", { method: "POST", body: { embedded: isEmbedded() } }).catch(() => {
    // The session is still good for now, and the next visit tries again.
  });
}

/** Runs the request that ends the session, then loads the start page so nothing stays in memory. */
export async function endSession(path: string, body: object): Promise<never> {
  expectSessionToEnd(true);
  try {
    await api(path, { method: "POST", body });
  } catch (cause) {
    expectSessionToEnd(false);
    throw cause;
  }
  dropSessionToken();
  window.location.replace("/");
  return new Promise(() => {});
}
