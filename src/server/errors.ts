import "server-only";

export type ErrorDetails = {
  /** Messages to show next to individual form fields. */
  fields?: Record<string, string>;
  contactId?: string;
};

/** A failure with a message that is safe to show to the person using the app. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ErrorDetails = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "EPIPE",
  "28000", // rejected role
  "28P01", // wrong password
  "3D000", // unknown database
  "53300", // too many connections
  "57P01", // shut down by an administrator
  "57P02",
  "57P03", // still starting up
]);
const CONNECTION_MESSAGE =
  /timeout exceeded when trying to connect|connection terminated|not currently accepting connections/i;
const MISSING_SCHEMA_CODES = new Set(["42P01", "42703"]);
const UNIQUE_VIOLATION = "23505";

// Drizzle wraps driver errors, so the original one has to be dug out of the cause chain.
function* causes(error: unknown): Generator<{ code: string; message: string }> {
  let current = error;
  for (let depth = 0; depth < 6 && current instanceof Error; depth += 1) {
    yield { code: "code" in current ? String(current.code) : "", message: current.message };
    current = current.cause;
  }
}

export function databaseFailure(error: unknown): ApiError | null {
  for (const { code, message } of causes(error)) {
    if (MISSING_SCHEMA_CODES.has(code)) {
      return new ApiError(
        503,
        "DB_SCHEMA_MISSING",
        "قاعدة البيانات متصلة، لكن جداولها غير منشأة بعد. شغّل الأمر npx drizzle-kit push ثم أعد المحاولة.",
      );
    }
    if (CONNECTION_CODES.has(code) || code.startsWith("08") || CONNECTION_MESSAGE.test(message)) {
      return new ApiError(
        503,
        "DB_UNAVAILABLE",
        "تعذّر الاتصال بقاعدة البيانات. انتظر قليلاً ثم أعد المحاولة.",
      );
    }
  }
  return null;
}

export function isUniqueViolation(error: unknown): boolean {
  for (const { code } of causes(error)) if (code === UNIQUE_VIOLATION) return true;
  return false;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return (
    databaseFailure(error) ??
    new ApiError(500, "SERVER_ERROR", "حدث خطأ غير متوقع في الخادم. أعد المحاولة بعد قليل.")
  );
}
