"use client";

import { createContext, useContext } from "react";
import useSWR from "swr";
import { api, type RequestError } from "@/lib/api-client";
import type { Contact, Conversation, CurrentUser } from "@/lib/types";

export const KEYS = {
  me: "/api/me",
  contacts: "/api/contacts",
  conversations: "/api/conversations",
} as const;

// With a live stream the poll is only a safety net. Without one it is what brings new messages in.
const POLL_WHILE_LIVE = 60_000;
const POLL_WITHOUT_STREAM = 4_000;

export const LiveContext = createContext(false);
export const UserContext = createContext<CurrentUser | null>(null);

function fetchJson<T>(path: string): Promise<T> {
  return api<T>(path);
}

export function useMe(): CurrentUser {
  const initial = useContext(UserContext);
  const { data } = useSWR<CurrentUser, RequestError>(KEYS.me, fetchJson, {
    fallbackData: initial ?? undefined,
    revalidateOnMount: false,
  });
  const user = data ?? initial;
  if (!user) throw new Error("useMe needs AppShell above it.");
  return user;
}

export function useConversations() {
  const isLive = useContext(LiveContext);
  return useSWR<Conversation[], RequestError>(KEYS.conversations, fetchJson, {
    refreshInterval: isLive ? POLL_WHILE_LIVE : POLL_WITHOUT_STREAM,
  });
}

export function useConversation(id: string) {
  const { data: list, error: listError } = useConversations();
  const listed = list?.find((conversation) => conversation.id === id);
  // One that was removed from the list can still be opened from a link.
  const isMissing = list !== undefined && !listed;
  const { data: single, error } = useSWR<Conversation, RequestError>(
    isMissing ? `${KEYS.conversations}/${id}` : null,
    fetchJson,
  );
  return { conversation: listed ?? single, failure: error ?? (list ? undefined : listError) };
}

export function useContacts() {
  return useSWR<Contact[], RequestError>(KEYS.contacts, fetchJson);
}

export function useContact(id: string) {
  const { data: list } = useContacts();
  return useSWR<Contact, RequestError>(`${KEYS.contacts}/${id}`, fetchJson, {
    fallbackData: list?.find((contact) => contact.id === id),
  });
}
