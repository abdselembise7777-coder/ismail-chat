import "server-only";
import { sql } from "drizzle-orm";
import { Client } from "pg";
import type { Executor } from "@/db";

const CHANNEL = "hudhud_changes";

type Subscriber = { onChange: (conversationId: string) => void; onLost: () => void };

/**
 * Listens to PostgreSQL notifications on one connection and hands them to open browser streams.
 * Going through the database keeps it working when several copies of the app are running.
 */
class ChangeFeed {
  private readonly subscribers = new Map<string, Set<Subscriber>>();
  private client: Client | null = null;
  private opening: Promise<void> | null = null;

  async subscribe(userId: string, subscriber: Subscriber): Promise<() => void> {
    await this.ensureOpen();
    const group = this.subscribers.get(userId) ?? new Set<Subscriber>();
    group.add(subscriber);
    this.subscribers.set(userId, group);
    return () => {
      group.delete(subscriber);
      if (group.size === 0 && this.subscribers.get(userId) === group) this.subscribers.delete(userId);
    };
  }

  private async ensureOpen() {
    if (this.client) return;
    this.opening ??= this.open().finally(() => {
      this.opening = null;
    });
    await this.opening;
  }

  private async open() {
    const client = new Client({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 5_000,
      keepAlive: true,
    });
    const lost = () => this.handleLoss(client);
    client.on("error", lost);
    client.on("end", lost);
    client.on("notification", ({ payload }) => this.dispatch(payload));
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    this.client = client;
  }

  /** Closing the streams makes browsers reconnect, which opens a fresh listener. */
  private handleLoss(client: Client) {
    if (this.client !== client) return;
    this.client = null;
    const everyone = [...this.subscribers.values()].flatMap((group) => [...group]);
    this.subscribers.clear();
    for (const subscriber of everyone) subscriber.onLost();
  }

  private dispatch(payload: string | undefined) {
    if (!payload) return;
    const change = JSON.parse(payload) as { users: string[]; conversationId: string };
    for (const userId of change.users) {
      for (const subscriber of this.subscribers.get(userId) ?? []) subscriber.onChange(change.conversationId);
    }
  }
}

const globalForFeed = globalThis as typeof globalThis & { __hudhudChangeFeed?: ChangeFeed };

export const changeFeed = (globalForFeed.__hudhudChangeFeed ??= new ChangeFeed());

/** Tells the given people that a conversation changed. Inside a transaction it is sent on commit. */
export async function announceChange(executor: Executor, userIds: string[], conversationId: string) {
  const payload = JSON.stringify({ users: [...new Set(userIds)], conversationId });
  await executor.execute(sql`select pg_notify(${CHANNEL}, ${payload})`);
}
