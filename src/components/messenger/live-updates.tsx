"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useSWRConfig } from "swr";
import { KEYS, LiveContext } from "./data";
import { refreshOpenThreads } from "./thread-store";

// The server pings every 15 seconds. Longer silence means the stream died without saying so.
const MAX_SILENCE = 40_000;
const RETRY_DELAY = 5_000;

/**
 * Reads the event stream until it ends. This is EventSource done by hand, because EventSource cannot send
 * the header that carries the session where cookies are refused.
 */
async function readEvents(signal: AbortSignal, onEvent: (type: string, data: string) => void) {
  const response = await fetch("/api/events", { signal, cache: "no-store" });
  if (!response.ok || !response.body) throw new Error(`The event stream was refused: ${response.status}`);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const events = (pending + value).split("\n\n");
    pending = events.pop() ?? "";
    for (const event of events) {
      const type = /^event: (.+)$/m.exec(event)?.[1];
      if (type) onEvent(type, /^data: (.+)$/m.exec(event)?.[1] ?? "{}");
    }
  }
}

/** Listens for changes and refreshes what they touch. While it is down, polling takes over. */
export function LiveUpdates({ children }: { children: ReactNode }) {
  const { mutate } = useSWRConfig();
  const [isLive, setIsLive] = useState(false);

  const handleChange = useEffectEvent((conversationId?: string) => {
    refreshOpenThreads(conversationId);
    void mutate(KEYS.conversations);
    if (conversationId) void mutate(`${KEYS.conversations}/${conversationId}`);
  });

  useEffect(() => {
    let isStopped = false;
    let attempt = new AbortController();
    let silence: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    function heard() {
      clearTimeout(silence);
      silence = setTimeout(() => attempt.abort(), MAX_SILENCE);
    }

    async function listen() {
      attempt = new AbortController();
      heard();
      try {
        await readEvents(attempt.signal, (type, data) => {
          heard();
          if (type === "ready") {
            setIsLive(true);
            // Something may have changed while there was no stream.
            handleChange();
          } else if (type === "change") {
            handleChange((JSON.parse(data) as { conversationId: string }).conversationId);
          }
        });
      } catch {
        // Refused or interrupted. Either way it is tried again below.
      }
      clearTimeout(silence);
      if (isStopped) return;
      setIsLive(false);
      retry = setTimeout(() => void listen(), RETRY_DELAY);
    }

    void listen();
    return () => {
      isStopped = true;
      clearTimeout(silence);
      clearTimeout(retry);
      attempt.abort();
    };
  }, []);

  return <LiveContext value={isLive}>{children}</LiveContext>;
}
