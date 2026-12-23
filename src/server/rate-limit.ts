import "server-only";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { ApiError } from "./errors";

function tooMany(resetAt: Date): ApiError {
  const minutes = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 60_000));
  const wait = minutes === 1 ? "دقيقة" : minutes === 2 ? "دقيقتين" : `${minutes} ${minutes <= 10 ? "دقائق" : "دقيقة"}`;
  return new ApiError(429, "RATE_LIMITED", `محاولات كثيرة خلال وقت قصير. انتظر ${wait} ثم أعد المحاولة.`);
}

async function record(key: string, windowSeconds: number) {
  const resetAt = new Date(Date.now() + windowSeconds * 1000);
  const expired = sql`${rateLimits.resetAt} < now()`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${expired} then excluded.reset_at else ${rateLimits.resetAt} end`,
      },
    })
    .returning();
  return row;
}

/** Counts this call, and refuses it once the limit for the window is passed. */
export async function limitCalls(key: string, limit: number, windowSeconds: number) {
  const row = await record(key, windowSeconds);
  if (row.count > limit) throw tooMany(row.resetAt);
}

/** Refuses once too many failures were recorded. Successful attempts are never counted. */
export async function assertNotLockedOut(key: string, limit: number) {
  const [row] = await db
    .select()
    .from(rateLimits)
    .where(and(eq(rateLimits.key, key), gt(rateLimits.resetAt, new Date())))
    .limit(1);
  if (row && row.count >= limit) throw tooMany(row.resetAt);
}

export async function recordFailure(key: string, windowSeconds: number) {
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
  await record(key, windowSeconds);
}

export function clientAddress(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}
