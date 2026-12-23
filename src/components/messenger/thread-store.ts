"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api, toRequestError, type RequestError } from "@/lib/api-client";
import type { Message, ThreadPage } from "@/lib/types";

/** A message written on this device that the server has not confirmed yet. */
export type Outgoing = {
  clientId: string;
  body: string;
  createdAt: string;
  failure: RequestError | null;
};

export type ThreadState = {
  status: "loading" | "ready" | "failed";
  messages: Message[];
  outbox: Outgoing[];
  hasMore: boolean;
  isLoadingOlder: boolean;
  failure: RequestError | null;
};

const EMPTY: ThreadState = {
  status: "loading",
  messages: [],
  outbox: [],
  hasMore: false,
  isLoadingOlder: false,
  failure: null,
};

function randomId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // randomUUID is missing on plain http, for example when testing from a phone on the same network.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

function merge(existing: Message[], incoming: Message[]): Message[] {
  if (incoming.length === 0) return existing;
  const byId = new Map(existing.map((message) => [message.id, message]));
  for (const message of incoming) {
    const known = byId.get(message.id);
    if (!known || message.rev >= known.rev) byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** The messages of one conversation. They stay in memory, so going back to it is instant. */
export class Thread {
  private state = EMPTY;
  private rev = 0;
  private refreshing: Promise<void> | null = null;
  private isRefreshQueued = false;
  private sending: Promise<void> = Promise.resolve();
  private readonly path: string;
  private readonly listeners = new Set<() => void>();

  constructor(conversationId: string) {
    this.path = `/api/conversations/${conversationId}/messages`;
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = () => this.state;

  get isOnScreen(): boolean {
    return this.listeners.size > 0;
  }

  /** Fetches only when the conversation has moved past what is already here. */
  catchUp(latestRev: number) {
    if (this.state.status !== "ready" || latestRev > this.rev) void this.refresh();
  }

  /** Loads the newest page the first time, and only the changes after that. */
  refresh(): Promise<void> {
    if (this.refreshing) {
      this.isRefreshQueued = true;
      return this.refreshing;
    }
    if (this.state.status === "failed") this.update({ status: "loading", failure: null });
    this.refreshing = this.fetchChanges().finally(() => {
      this.refreshing = null;
      if (this.isRefreshQueued) {
        this.isRefreshQueued = false;
        void this.refresh();
      }
    });
    return this.refreshing;
  }

  private async fetchChanges() {
    const isFirstLoad = this.state.status !== "ready";
    try {
      const changes = isFirstLoad ? null : await api<ThreadPage>(`${this.path}?since=${this.rev}`);
      if (changes && !changes.hasMore) {
        this.applyChanges(changes);
        return;
      }
      // Either nothing is loaded yet, or too much changed to patch. Start from the newest page.
      const page = await api<ThreadPage>(this.path);
      this.rev = page.rev;
      this.update({ status: "ready", messages: page.messages, hasMore: page.hasMore, failure: null });
    } catch (cause) {
      // Later failures leave the screen as it is. The next signal or poll will try again.
      if (isFirstLoad) this.update({ status: "failed", failure: toRequestError(cause) });
    }
  }

  private applyChanges({ messages: changed, rev, clearedUpTo }: ThreadPage) {
    const oldest = this.state.messages[0]?.id ?? 0;
    // Changes further up than what is loaded will come with their own page.
    const relevant = this.state.hasMore ? changed.filter((message) => message.id >= oldest) : changed;
    this.rev = Math.max(this.rev, rev);
    this.update({
      messages: merge(this.state.messages, relevant).filter((message) => message.id > clearedUpTo),
    });
  }

  async loadOlder() {
    const [oldest] = this.state.messages;
    if (!oldest || !this.state.hasMore || this.state.isLoadingOlder) return;
    this.update({ isLoadingOlder: true });
    try {
      const page = await api<ThreadPage>(`${this.path}?before=${oldest.id}`);
      this.update({ messages: merge(this.state.messages, page.messages), hasMore: page.hasMore });
    } catch {
      // The button stays in place for another try.
    } finally {
      this.update({ isLoadingOlder: false });
    }
  }

  send(body: string) {
    const item: Outgoing = {
      clientId: randomId(),
      body,
      createdAt: new Date().toISOString(),
      failure: null,
    };
    this.update({ outbox: [...this.state.outbox, item] });
    this.deliver(item);
  }

  retry(clientId: string) {
    const item = this.state.outbox.find((outgoing) => outgoing.clientId === clientId);
    if (!item) return;
    this.setFailure(clientId, null);
    this.deliver(item);
  }

  discard(clientId: string) {
    this.update({ outbox: this.state.outbox.filter((item) => item.clientId !== clientId) });
  }

  /** One at a time, so messages arrive in the order they were written. */
  private deliver({ clientId, body }: Outgoing) {
    this.sending = this.sending.then(async () => {
      if (!this.state.outbox.some((item) => item.clientId === clientId)) return;
      try {
        const message = await api<Message>(this.path, { method: "POST", body: { body, clientId } });
        this.update({ messages: merge(this.state.messages, [message]) });
      } catch (cause) {
        this.setFailure(clientId, toRequestError(cause));
      }
    });
  }

  private setFailure(clientId: string, failure: RequestError | null) {
    this.update({
      outbox: this.state.outbox.map((item) => (item.clientId === clientId ? { ...item, failure } : item)),
    });
  }

  async edit(messageId: number, body: string) {
    const message = await api<Message>(`/api/messages/${messageId}`, { method: "PATCH", body: { body } });
    this.update({ messages: merge(this.state.messages, [message]) });
  }

  async remove(messageId: number) {
    const message = await api<Message>(`/api/messages/${messageId}`, { method: "DELETE" });
    this.update({ messages: merge(this.state.messages, [message]) });
  }

  private update(patch: Partial<ThreadState>) {
    const next = { ...this.state, ...patch };
    // A stored message replaces its outgoing twin in the same step, so nothing flickers.
    const stored = new Set(next.messages.map((message) => message.clientId));
    next.outbox = next.outbox.filter((item) => !stored.has(item.clientId));
    this.state = next;
    for (const listener of this.listeners) listener();
  }
}

const threads = new Map<string, Thread>();

function getThread(conversationId: string): Thread {
  const known = threads.get(conversationId);
  if (known) return known;
  const thread = new Thread(conversationId);
  // The server renders for many people, so it must never remember a thread.
  if (typeof window !== "undefined") threads.set(conversationId, thread);
  return thread;
}

/** Brings open conversations up to date: one of them, or all after a lost connection. */
export function refreshOpenThreads(conversationId?: string) {
  for (const [id, thread] of threads) {
    if (thread.isOnScreen && (!conversationId || id === conversationId)) void thread.refresh();
  }
}

export function forgetThread(conversationId: string) {
  threads.delete(conversationId);
}

export function useThread(conversationId: string, latestRev: number) {
  const thread = getThread(conversationId);
  const state = useSyncExternalStore(thread.subscribe, thread.getSnapshot, () => EMPTY);
  useEffect(() => {
    thread.catchUp(latestRev);
  }, [thread, latestRev]);
  return { thread, state };
}
