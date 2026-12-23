import { APP_NAME } from "./brand";
import { SESSION_HEADER } from "./session-cookie";
import { dropSessionToken, getSessionToken } from "./session-token";

const TIMEOUT_MS = 15_000;

/** A failed request, with a message ready to be shown. */
export class RequestError extends Error {
  constructor(
    /** 0 when no answer arrived at all. */
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
    readonly contactId?: string,
  ) {
    super(message);
    this.name = "RequestError";
  }

  /** The connection or the server is at fault, so trying again later may work. */
  get isTemporary(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

export function toRequestError(cause: unknown): RequestError {
  if (cause instanceof RequestError) return cause;
  console.error(`[${APP_NAME}]`, cause);
  return new RequestError(0, "UNEXPECTED", "حدث خطأ غير متوقع في الصفحة. حدّث الصفحة وأعد المحاولة.");
}

type ErrorPayload = {
  error?: { code?: string; message?: string; fields?: Record<string, string>; contactId?: string };
};

function noAnswer(): RequestError {
  return navigator.onLine
    ? new RequestError(0, "NETWORK", "تعذّر الوصول إلى الخادم. تحقق من اتصالك ثم أعد المحاولة.")
    : new RequestError(0, "OFFLINE", "لا يوجد اتصال بالإنترنت. تحقق من الشبكة ثم أعد المحاولة.");
}

function fromResponse(status: number, payload: ErrorPayload | null): RequestError {
  const error = payload?.error;
  return new RequestError(
    status,
    error?.code ?? `HTTP_${status}`,
    error?.message ?? "الخادم لا يستجيب كما ينبغي. أعد المحاولة بعد قليل.",
    error?.fields,
    error?.contactId,
  );
}

let isEndingSession = false;

/** Signing out makes requests that are still running fail. That is expected, not an expired session. */
export function expectSessionToEnd(isExpected: boolean) {
  isEndingSession = isExpected;
}

/** Every request to the app's own API goes through here, so failures always look the same. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { method = "GET", body } = init;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  // Where the browser refuses cookies, the session travels in these headers instead. See lib/session-token.ts.
  const token = getSessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers[SESSION_HEADER] = token;
  }
  let error: RequestError;
  try {
    const response = await fetch(path, {
      method,
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (response.ok && payload !== null) return payload as T;
    error = fromResponse(response.status, payload as ErrorPayload | null);
  } catch {
    error = noAnswer();
  }

  console.error(`[${APP_NAME}] ${method} ${path} -> ${error.status} ${error.code}: ${error.message}`);
  if (error.code === "UNAUTHENTICATED" && !isEndingSession) {
    dropSessionToken();
    const here = encodeURIComponent(window.location.pathname);
    window.location.replace(`/?expired=1&next=${here}`);
  }
  throw error;
}
