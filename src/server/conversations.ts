import "server-only";
import { and, desc, eq, gt, lte, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Executor } from "@/db";
import { contacts, conversationMembers, conversations, messages, users } from "@/db/schema";
import type { Conversation, CurrentUser, StartedConversation } from "@/lib/types";
import { emailError, labelError, normalizeEmail, normalizeLine } from "@/lib/validation";
import { ApiError } from "./errors";
import { announceChange } from "./realtime";
import { assertValid, isUuid } from "./route";

const LIST_LIMIT = 300;
const PREVIEW_LENGTH = 160;
const SELF_TITLE = "ملاحظاتي";

const peer = alias(users, "peer");
const peerMember = alias(conversationMembers, "peer_member");

function notFound(): ApiError {
  return new ApiError(404, "CONVERSATION_NOT_FOUND", "المحادثة غير موجودة، أو لا تملك صلاحية فتحها.");
}

// Starts from the person's own membership rows, so only their conversations can ever come back.
async function findConversations(userId: string, condition: SQL): Promise<Conversation[]> {
  const last = db
    .select({
      body: sql<string>`left(${messages.body}, ${PREVIEW_LENGTH})`.as("body"),
      senderId: messages.senderId,
      createdAt: messages.createdAt,
      deletedAt: messages.deletedAt,
    })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversations.id),
        gt(messages.id, conversationMembers.clearedUpToId),
      ),
    )
    .orderBy(desc(messages.id))
    .limit(1)
    .as("last_message");

  const activityAt = sql`coalesce(${last.createdAt}, ${conversationMembers.openedAt})`.mapWith(
    messages.createdAt,
  );

  const rows = await db
    .select({
      id: conversations.id,
      rev: conversations.rev,
      readUpTo: conversationMembers.lastReadMessageId,
      peerId: peer.id,
      peerName: peer.name,
      peerEmail: peer.email,
      peerAbout: peer.about,
      peerDeletedAt: peer.deletedAt,
      peerReadUpTo: peerMember.lastReadMessageId,
      contactId: contacts.id,
      label: contacts.label,
      lastBody: last.body,
      lastSenderId: last.senderId,
      lastDeletedAt: last.deletedAt,
      activityAt: activityAt.as("activity_at"),
      unread: sql<number>`(
        select count(*) from ${messages} as unseen
        where unseen.conversation_id = ${conversations.id}
          and unseen.id > greatest(${conversationMembers.lastReadMessageId}, ${conversationMembers.clearedUpToId})
          and unseen.sender_id <> ${userId}
          and unseen.deleted_at is null
      )`.mapWith(Number),
    })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .innerJoin(
      peer,
      eq(
        peer.id,
        sql`case when ${conversations.userLowId} = ${userId} then ${conversations.userHighId} else ${conversations.userLowId} end`,
      ),
    )
    .leftJoin(
      peerMember,
      and(eq(peerMember.conversationId, conversations.id), eq(peerMember.userId, peer.id)),
    )
    .leftJoin(contacts, and(eq(contacts.ownerId, userId), eq(contacts.email, peer.email)))
    .leftJoinLateral(last, sql`true`)
    .where(and(eq(conversationMembers.userId, userId), condition))
    .orderBy(desc(activityAt))
    .limit(LIST_LIMIT);

  return rows.map((row) => {
    const isSelf = row.peerId === userId;
    const deleted = row.peerDeletedAt !== null;
    return {
      id: row.id,
      title: isSelf ? SELF_TITLE : row.label || row.peerName,
      isSelf,
      peer: { email: deleted ? "" : row.peerEmail, about: row.peerAbout, deleted },
      contactId: row.contactId,
      lastMessage:
        row.lastSenderId === null
          ? null
          : { body: row.lastBody ?? "", mine: row.lastSenderId === userId, deleted: row.lastDeletedAt !== null },
      activityAt: row.activityAt.toISOString(),
      unread: row.unread,
      readUpTo: row.readUpTo,
      peerReadUpTo: row.peerReadUpTo ?? 0,
      rev: row.rev,
    };
  });
}

export function listConversations(userId: string): Promise<Conversation[]> {
  return findConversations(userId, eq(conversationMembers.hidden, false));
}

export async function getConversation(userId: string, id: string): Promise<Conversation> {
  const [conversation] = isUuid(id) ? await findConversations(userId, eq(conversations.id, id)) : [];
  if (!conversation) throw notFound();
  return conversation;
}

/** The permission check behind every message: only the two people in a conversation pass. */
export async function requireMember(userId: string, conversationId: string) {
  const [member] = isUuid(conversationId)
    ? await db
        .select({
          clearedUpToId: conversationMembers.clearedUpToId,
          rev: conversations.rev,
          userLowId: conversations.userLowId,
          userHighId: conversations.userHighId,
        })
        .from(conversationMembers)
        .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
        .where(
          and(
            eq(conversationMembers.conversationId, conversationId),
            eq(conversationMembers.userId, userId),
          ),
        )
        .limit(1)
    : [];
  if (!member) throw notFound();
  return member;
}

/** Saves the person as a contact, then opens the conversation if their email has an account. */
export async function startConversation(
  user: CurrentUser,
  input: { email: string; label: string },
): Promise<StartedConversation> {
  const email = normalizeEmail(input.email);
  const label = normalizeLine(input.label);
  assertValid({ email: emailError(email), label: labelError(label) });

  return db.transaction(async (tx) => {
    let contactId: string | null = null;
    if (email !== user.email) {
      const [contact] = await tx
        .insert(contacts)
        .values({ ownerId: user.id, email, label })
        .onConflictDoUpdate({
          target: [contacts.ownerId, contacts.email],
          // Leaving the name empty keeps the one already saved.
          set: label ? { label, updatedAt: new Date() } : { email },
        })
        .returning({ id: contacts.id });
      contactId = contact.id;
    }

    const [other] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (!other) return { conversationId: null, contactId };

    const [userLowId, userHighId] = [user.id, other.id].sort();
    const [conversation] = await tx
      .insert(conversations)
      .values({ userLowId, userHighId })
      .onConflictDoUpdate({
        target: [conversations.userLowId, conversations.userHighId],
        set: { userLowId },
      })
      .returning({ id: conversations.id });

    // The other side sees nothing until the first message arrives.
    await tx
      .insert(conversationMembers)
      .values(
        [...new Set([userLowId, userHighId])].map((userId) => ({
          conversationId: conversation.id,
          userId,
          hidden: userId !== user.id,
        })),
      )
      .onConflictDoNothing();
    await tx
      .update(conversationMembers)
      .set({ hidden: false, openedAt: new Date() })
      .where(
        and(
          eq(conversationMembers.conversationId, conversation.id),
          eq(conversationMembers.userId, user.id),
          eq(conversationMembers.hidden, true),
        ),
      );
    return { conversationId: conversation.id, contactId };
  });
}

/** Erases messages that both sides have removed, since nobody can see them any more. */
export async function purgeUnreachableMessages(executor: Executor, conversationId: string) {
  await executor.delete(messages).where(
    and(
      eq(messages.conversationId, conversationId),
      lte(
        messages.id,
        sql`(select min(${conversationMembers.clearedUpToId}) from ${conversationMembers} where ${conversationMembers.conversationId} = ${conversationId})`,
      ),
    ),
  );
}

/** Removes the conversation from this person's side only. The other person keeps their copy. */
export async function deleteConversation(userId: string, conversationId: string): Promise<void> {
  await requireMember(userId, conversationId);
  await db.transaction(async (tx) => {
    const [latest] = await tx
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.id))
      .limit(1);
    const clearedUpToId = sql`greatest(${conversationMembers.clearedUpToId}, ${latest?.id ?? 0}::bigint)`;
    await tx
      .update(conversationMembers)
      .set({ hidden: true, clearedUpToId })
      .where(
        and(
          eq(conversationMembers.conversationId, conversationId),
          eq(conversationMembers.userId, userId),
        ),
      );
    await purgeUnreachableMessages(tx, conversationId);
    await announceChange(tx, [userId], conversationId);
  });
}
