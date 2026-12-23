"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { api, toRequestError, type RequestError } from "@/lib/api-client";
import type { StartedConversation } from "@/lib/types";
import { KEYS } from "./data";

/** Opens the conversation with an email, creating it when needed. */
export function useStartConversation() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [opening, setOpening] = useState<string | null>(null);
  const [failure, setFailure] = useState<RequestError | null>(null);

  /** Resolves with the saved contact when the email has no account to talk to yet. */
  async function start(email: string, label = ""): Promise<StartedConversation> {
    const started = await api<StartedConversation>(KEYS.conversations, {
      method: "POST",
      body: { email, label },
    });
    void mutate(KEYS.contacts);
    void mutate(KEYS.conversations);
    if (started.conversationId) router.push(`/chats/${started.conversationId}`);
    return started;
  }

  /** For buttons: remembers which one is busy, and keeps the failure so it can be shown. */
  async function open(email: string) {
    setOpening(email);
    setFailure(null);
    try {
      await start(email);
    } catch (cause) {
      setFailure(toRequestError(cause));
    } finally {
      setOpening(null);
    }
  }

  return { start, open, opening, failure };
}
