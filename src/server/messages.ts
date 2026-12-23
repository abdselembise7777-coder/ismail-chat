import "server-only";
import { and, asc, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversationMembers, conversations, messages, users } from "@/db/schema";
import type { Message, ThreadPage } from "@/lib/types";
import { messageError, normalizeMessage } from "@/lib/validation";
import { requireMember } from "./conversations";
import { ApiError } from "./errors";
import { announceChange } from "./realtime";
import { assertValid, isUuid } from "./route";

const PAGE_SIZE = 40;
const MAX_CHANGES = 200;

function toMessage(row: typeof messages.$inferSelect, viewerId: string): Message {
  return {
    id: row.id,
    clientId: row.clientId,
    mine: row.senderId === viewerId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deleted: row.deletedAt !== null,
    rev: row.rev,
  };
}

/** The newest page by default, an older page with `before`, or only what changed with `since`. */
export async function readThread(
  userId: string,
  conversationId: string,
  cursor: { before?: number; since?: number },
): Promise<ThreadPage> {
  // The revision is read before the messages. A change landing in between is then sent twice, never missed.
  const member = await requireMember(userId, conversationId);
  const visible = and(
    eq(messages.conversationId, conversationId),
    gt(messages.id, member.clearedUpToId),
  );
  const page = { rev: member.rev, clearedUpTo: member.clearedUpToId };

  if (cursor.since !== undefined) {
    const rows = await db
      .select()
      .from(messages)
      .where(and(visible, gt(messages.rev, cursor.since)))
      .orderBy(asc(messages.id))
      .limit(MAX_CHANGES + 1);
    return {
      ...page,
      messages: rows.slice(0, MAX_CHANGES).map((row) => toMessage(row, userId)),
      hasMore: rows.length > MAX_CHANGES,
    };
  }

  const rows = await db
    .select()
    .from(messages)
    .where(cursor.before === undefined ? visible : and(visible, lt(messages.id, cursor.before)))
    .orderBy(desc(messages.id))
    .limit(PAGE_SIZE + 1);
  return {
    ...page,
    messages: rows
      .slice(0, PAGE_SIZE)
      .reverse()
      .map((row) => toMessage(row, userId)),
    hasMore: rows.length > PAGE_SIZE,
  };
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  input: { body: string; clientId: string },
): Promise<Message> {
  const body = normalizeMessage(input.body);
  assertValid({
    body: messageError(body),
    clientId: isUuid(input.clientId) ? null : "معرّف الرسالة غير صالح.",
  });
  const { userLowId, userHighId } = await requireMember(userId, conversationId);
  const peerId = userLowId === userId ? userHighId : userLowId;

  return db.transaction(async (tx) => {
    // Locking the conversation first keeps revisions in the order they are committed.
    const [conversation] = await tx
      .update(conversations)
      .set({ rev: sql`${conversations.rev} + 1` })
      .where(eq(conversations.id, conversationId))
      .returning({ rev: conversations.rev });

    const [recipient] = await tx
      .select({ deletedAt: users.deletedAt })
      .from(users)
      .where(eq(users.id, peerId));
    if (!recipient || recipient.deletedAt) {
      throw new ApiError(409, "PEER_DELETED", "لا يمكن الإرسال، فقد حذف الطرف الآخر حسابه.");
    }

    const [created] = await tx
      .insert(messages)
      .values({ conversationId, senderId: userId, clientId: input.clientId, body, rev: conversation.rev })
      .onConflictDoNothing({ target: [messages.senderId, messages.clientId] })
      .returning();
    if (!created) {
      // An earlier attempt was stored but its reply never arrived. Answer with the stored message.
      const [stored] = await tx
        .select()
        .from(messages)
        .where(and(eq(messages.senderId, userId), eq(messages.clientId, input.clientId)));
      return toMessage(stored, userId);
    }

    await tx
      .update(conversationMembers)
      .set({ hidden: false })
      .where(eq(conversationMembers.conversationId, conversationId));
    await tx
      .update(conversationMembers)
      .set({ lastReadMessageId: created.id })
      .where(
        and(eq(conversationMembers.conversationId, conversationId), eq(conversationMembers.userId, userId)),
      );
    await announceChange(tx, [userId, peerId], conversationId);
    return toMessage(created, userId);
  });
}

/** Only the sender may change a message. Outsiders are told it does not exist. */
async function requireOwnMessage(userId: string, messageId: number) {
  const [row] = Number.isSafeInteger(messageId)
    ? await db
        .select({
          senderId: messages.senderId,
          conversationId: messages.conversationId,
          deletedAt: messages.deletedAt,
          userLowId: conversations.userLowId,
          userHighId: conversations.userHighId,
        })
        .from(messages)
        .innerJoin(conversations, eq(conversations.id, messages.conversationId))
        .innerJoin(
          conversationMembers,
          and(
            eq(conversationMembers.conversationId, messages.conversationId),
            eq(conversationMembers.userId, userId),
          ),
        )
        .where(eq(messages.id, messageId))
        .limit(1)
    : [];
  if (!row || row.deletedAt) throw new ApiError(404, "MESSAGE_NOT_FOUND", "الرسالة غير موجودة أو حُذفت.");
  if (row.senderId !== userId) {
    throw new ApiError(403, "NOT_YOUR_MESSAGE", "لا يمكنك تعديل رسالة أرسلها شخص آخر أو حذفها.");
  }
  return row;
}

async function changeOwnMessage(
  userId: string,
  messageId: number,
  change: Partial<typeof messages.$inferInsert>,
): Promise<Message> {
  const { conversationId, userLowId, userHighId } = await requireOwnMessage(userId, messageId);
  return db.transaction(async (tx) => {
    const [conversation] = await tx
      .update(conversations)
      .set({ rev: sql`${conversations.rev} + 1` })
      .where(eq(conversations.id, conversationId))
      .returning({ rev: conversations.rev });
    const [updated] = await tx
      .update(messages)
      .set({ ...change, rev: conversation.rev })
      .where(and(eq(messages.id, messageId), eq(messages.senderId, userId), isNull(messages.deletedAt)))
      .returning();
    if (!updated) throw new ApiError(404, "MESSAGE_NOT_FOUND", "الرسالة غير موجودة أو حُذفت.");
    await announceChange(tx, [userLowId, userHighId], conversationId);
    return toMessage(updated, userId);
  });
}

export async function editMessage(userId: string, messageId: number, text: string): Promise<Message> {
  const body = normalizeMessage(text);
  assertValid({ body: messageError(body) });
  return changeOwnMessage(userId, messageId, { body, editedAt: new Date() });
}

/** Deletes for both sides. The text itself is erased; only an empty marker stays in place. */
export async function deleteMessage(userId: string, messageId: number): Promise<Message> {
  return changeOwnMessage(userId, messageId, { body: "", deletedAt: new Date() });
}

export async function markRead(userId: string, conversationId: string, upTo: number): Promise<void> {
  const { userLowId, userHighId } = await requireMember(userId, conversationId);
  if (!Number.isSafeInteger(upTo) || upTo <= 0) return;
  const newest = sql`(select coalesce(max(${messages.id}), 0) from ${messages} where ${messages.conversationId} = ${conversationId})`;
  const updated = await db
    .update(conversationMembers)
    .set({ lastReadMessageId: sql`least(${upTo}::bigint, ${newest})` })
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId),
        lt(conversationMembers.lastReadMessageId, upTo),
      ),
    )
    .returning({ userId: conversationMembers.userId });
  if (updated.length > 0) await announceChange(db, [userLowId, userHighId], conversationId);
}
