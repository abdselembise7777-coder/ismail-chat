import { SESSION_HEADER, SESSION_STORAGE_KEY } from "./session-cookie";

/*
 * Some browsers refuse every cookie inside another site's frame. Only there, the page keeps the session
 * itself and sends it with each request. Where cookies work, scripts never get to see the session.
 */

let token: string | null = null;
let isWrapped = false;

function isOwnRequest(input: RequestInfo | URL): boolean {
  const address = input instanceof Request ? input.url : input;
  // A relative address can only mean this app, whatever the frame's origin is.
  if (typeof address === "string" && address.startsWith("/") && !address.startsWith("//")) return true;
  try {
    // window.location.origin is "null" in a frame that cannot store anything, so the address is the truth.
    const own = new URL(window.location.href).origin;
    return new URL(address, window.location.href).origin === own;
  } catch {
    return false;
  }
}

/**
 * Adds the session to a request's address. Headers can be dropped on the way through; the address cannot.
 * Page data arrives as an absolute address, so both forms are handled.
 */
function withSession(address: string): string {
  if (!token) return address;
  let url: URL;
  try {
    url = new URL(address, window.location.href);
  } catch {
    return address;
  }
  if (url.origin !== new URL(window.location.href).origin) return address;
  url.searchParams.set("s", token);
  return address.startsWith("/") && !address.startsWith("//") ? `${url.pathname}${url.search}` : url.toString();
}

/** Next.js changes pages with requests of its own. Wrapping fetch is the only way to reach those too. */
function sendWithEveryRequest() {
  if (isWrapped) return;
  isWrapped = true;
  const send = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (!token || !isOwnRequest(input)) return send(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    // The standard header first: some platforms drop unknown x- headers on the way through.
    headers.set("Authorization", `Bearer ${token}`);
    headers.set(SESSION_HEADER, token);
    // Page data arrives as a URL object, the API as a path. Both carry the session in the address.
    const address = input instanceof Request ? input.url : input.toString();
    return send(withSession(address), { ...init, headers });
  };
}

export function getSessionToken(): string | null {
  return token;
}

export function hasSessionToken(): boolean {
  return token !== null;
}

export function keepSessionToken(value: string) {
  token = value;
  sendWithEveryRequest();
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, value);
  } catch {
    // Storage is blocked as well. The session then lasts until the page is loaded again.
  }
}

export function dropSessionToken() {
  token = null;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
}

if (typeof window !== "undefined") {
  try {
    token = window.localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    // Storage is blocked, so there is nothing to pick up.
  }
  // A frame that stores nothing keeps the session in the address instead.
  if (!token && window.location.hash.startsWith("#s=")) {
    token = window.location.hash.slice(3) || null;
  }
  if (token) sendWithEveryRequest();
}
