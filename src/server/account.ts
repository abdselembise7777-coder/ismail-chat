import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts, conversationMembers, conversations, messages, sessions, users } from "@/db/schema";
import type { CurrentUser } from "@/lib/types";
import {
  aboutError,
  emailError,
  nameError,
  newPasswordError,
  normalizeEmail,
  normalizeLine,
  normalizeName,
} from "@/lib/validation";
import { endOtherSessions } from "./auth";
import { purgeUnreachableMessages } from "./conversations";
import { ApiError } from "./errors";
import { hashPassword, verifyPassword } from "./password";
import { assertNotLockedOut, limitCalls, recordFailure } from "./rate-limit";
import { announceChange } from "./realtime";
import { assertValid } from "./route";

const LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_SECONDS = 15 * 60;
// Generous, because phone networks put many people behind one address.
const REGISTRATIONS_PER_HOUR = 200;
const DELETED_NAME = "حساب محذوف";

const profile = { id: users.id, name: users.name, email: users.email, about: users.about };

export async function register(input: {
  name: string;
  email: string;
  password: string;
  address: string;
}): Promise<CurrentUser> {
  const name = normalizeName(input.name);
  const email = normalizeEmail(input.email);
  assertValid({
    name: nameError(name),
    email: emailError(email),
    password: newPasswordError(input.password),
  });
  await limitCalls(`register:${input.address}`, REGISTRATIONS_PER_HOUR, 60 * 60);
  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash: await hashPassword(input.password) })
    .onConflictDoNothing({ target: users.email })
    .returning(profile);
  // Someone who already has an account and used this form anyway. With the right password they get in.
  return user ?? signInInstead(input);
}

async function signInInstead(input: { email: string; password: string; address: string }): Promise<CurrentUser> {
  try {
    return await signIn(input);
  } catch (error) {
    if (!(error instanceof ApiError) || error.code !== "BAD_CREDENTIALS") throw error;
    throw new ApiError(409, "EMAIL_TAKEN", "هذا البريد مسجّل مسبقاً.", {
      fields: { email: "هذا البريد مسجّل مسبقاً." },
    });
  }
}

export async function signIn(input: { email: string; password: string; address: string }): Promise<CurrentUser> {
  const email = normalizeEmail(input.email);
  assertValid({
    email: emailError(email),
    password: input.password ? null : "اكتب كلمة المرور.",
  });
  const lockKey = `login:${email}:${input.address}`;
  await assertNotLockedOut(lockKey, LOGIN_ATTEMPTS);
  const [user] = await db
    .select({ ...profile, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  const isValid = await verifyPassword(input.password, user?.passwordHash);
  if (!user || !isValid) {
    await recordFailure(lockKey, LOGIN_WINDOW_SECONDS);
    throw new ApiError(401, "BAD_CREDENTIALS", "البريد أو كلمة المرور غير صحيحة.");
  }
  return { id: user.id, name: user.name, email: user.email, about: user.about };
}

export async function updateProfile(
  userId: string,
  input: { name: string; about: string },
): Promise<CurrentUser> {
  const name = normalizeName(input.name);
  const about = normalizeLine(input.about);
  assertValid({ name: nameError(name), about: aboutError(about) });
  const [user] = await db
    .update(users)
    .set({ name, about, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning(profile);
  return user;
}

async function confirmPassword(userId: string, password: string, field: string) {
  const lockKey = `confirm:${userId}`;
  await assertNotLockedOut(lockKey, LOGIN_ATTEMPTS);
  const [user] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (await verifyPassword(password, user?.hash)) return;
  await recordFailure(lockKey, LOGIN_WINDOW_SECONDS);
  const message = "كلمة المرور الحالية غير صحيحة.";
  throw new ApiError(422, "WRONG_PASSWORD", message, { fields: { [field]: message } });
}

export async function changePassword(userId: string, input: { current: string; next: string }) {
  assertValid({
    currentPassword: input.current ? null : "اكتب كلمة المرور الحالية.",
    newPassword: newPasswordError(input.next),
  });
  await confirmPassword(userId, input.current, "currentPassword");
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(input.next), updatedAt: new Date() })
    .where(eq(users.id, userId));
  await endOtherSessions(userId);
}

/**
 * Erases everything that identifies the person and frees their email. An anonymous row stays behind,
 * so the people they wrote to keep their own conversations.
 */
export async function deleteAccount(userId: string, password: string) {
  assertValid({ password: password ? null : "اكتب كلمة المرور لتأكيد الحذف." });
  await confirmPassword(userId, password, "password");
  await db.transaction(async (tx) => {
    const memberships = await tx
      .select({
        conversationId: conversations.id,
        userLowId: conversations.userLowId,
        userHighId: conversations.userHighId,
      })
      .from(conversationMembers)
      .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
      .where(eq(conversationMembers.userId, userId));

    const [latest] = await tx.select({ id: messages.id }).from(messages).orderBy(desc(messages.id)).limit(1);
    await tx
      .update(conversationMembers)
      .set({ hidden: true, clearedUpToId: latest?.id ?? 0 })
      .where(eq(conversationMembers.userId, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(contacts).where(eq(contacts.ownerId, userId));
    await tx
      .update(users)
      .set({
        name: DELETED_NAME,
        email: `deleted:${userId}`,
        passwordHash: "",
        about: "",
        deletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    for (const { conversationId, userLowId, userHighId } of memberships) {
      await purgeUnreachableMessages(tx, conversationId);
      await announceChange(tx, [userLowId, userHighId], conversationId);
    }
  });
}
