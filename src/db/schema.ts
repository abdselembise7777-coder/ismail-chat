import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const instant = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    // Stored lower-cased. Deleting an account swaps in a placeholder, which frees the address.
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    about: text("about").notNull().default(""),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
    deletedAt: instant("deleted_at"),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    // Only a hash is kept, so a leaked table cannot be used to sign in.
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Decides which kind of cookie the session needs each time it is renewed.
    startedInFrame: boolean("started_in_frame").notNull().default(false),
    createdAt: instant("created_at").notNull().defaultNow(),
    expiresAt: instant("expires_at").notNull(),
  },
  (table) => [
    index("sessions_user_idx").on(table.userId),
    index("sessions_expires_idx").on(table.expiresAt),
  ],
);

// A contact points at an email rather than an account, so people can be saved before they join.
export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    label: text("label").notNull().default(""),
    createdAt: instant("created_at").notNull().defaultNow(),
    updatedAt: instant("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("contacts_owner_email_idx").on(table.ownerId, table.email),
    index("contacts_email_idx").on(table.email),
  ],
);

// One row per pair of people. The ids are sorted so a pair can never have two conversations.
export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userLowId: uuid("user_low_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userHighId: uuid("user_high_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Goes up with every new, edited or deleted message, so clients can ask for changes only.
    rev: bigint("rev", { mode: "number" }).notNull().default(0),
    createdAt: instant("created_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("conversations_pair_idx").on(table.userLowId, table.userHighId),
    index("conversations_high_idx").on(table.userHighId),
    check("conversations_pair_order", sql`${table.userLowId} <= ${table.userHighId}`),
  ],
);

// What each side sees: how far they have read, and what they removed from their own copy.
export const conversationMembers = pgTable(
  "conversation_members",
  {
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastReadMessageId: bigint("last_read_message_id", { mode: "number" }).notNull().default(0),
    clearedUpToId: bigint("cleared_up_to_id", { mode: "number" }).notNull().default(0),
    hidden: boolean("hidden").notNull().default(false),
    openedAt: instant("opened_at").notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.conversationId, table.userId] }),
    index("conversation_members_user_idx").on(table.userId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Chosen by the sender's device, so retrying a send never stores the message twice.
    clientId: uuid("client_id").notNull(),
    body: text("body").notNull(),
    rev: bigint("rev", { mode: "number" }).notNull(),
    createdAt: instant("created_at").notNull().defaultNow(),
    editedAt: instant("edited_at"),
    deletedAt: instant("deleted_at"),
  },
  (table) => [
    index("messages_conversation_idx").on(table.conversationId, table.id),
    index("messages_conversation_rev_idx").on(table.conversationId, table.rev),
    uniqueIndex("messages_sender_client_idx").on(table.senderId, table.clientId),
  ],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: instant("reset_at").notNull(),
});
