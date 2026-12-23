import "server-only";
import { createHash, randomBytes } from "node:crypto";

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only hashes are stored, so reading the database is not enough to sign in as someone. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
