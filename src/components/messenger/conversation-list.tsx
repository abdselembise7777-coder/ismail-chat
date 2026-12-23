"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { LocalTime } from "@/components/ui/browser-state";
import { buttonClass } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { PlusIcon } from "@/components/ui/icons";
import { ErrorNotice } from "@/components/ui/notice";
import { countLabel, foldForSearch, formatListStamp } from "@/lib/format";
import type { Conversation } from "@/lib/types";
import { useConversations } from "./data";
import { NoConversations } from "./chats-home";
import { ListHeader, SearchField } from "./panes";

export function ConversationList() {
  const { data: conversations = [], error } = useConversations();
  const { id: openId } = useParams<{ id?: string }>();
  const [query, setQuery] = useState("");

  const wanted = foldForSearch(query);
  const visible = conversations.filter(({ title, peer, lastMessage }) =>
    foldForSearch(`${title} ${peer.email} ${lastMessage?.body ?? ""}`).includes(wanted),
  );

  return (
    <>
      <ListHeader
        title="المحادثات"
        action={
          <Link href="/chats/new" className={buttonClass({ variant: "accent", size: "sm" })}>
            <PlusIcon className="size-5" />
            محادثة جديدة
          </Link>
        }
      />
      {error && !error.isTemporary && <ErrorNotice error={error} className="mx-4 mb-3" />}
      {conversations.length === 0 ? (
        <>
          <NoConversations className="md:hidden" />
          <p className="hidden px-6 py-8 text-center text-soft md:block">تظهر محادثاتك هنا.</p>
        </>
      ) : (
        <>
          <SearchField label="ابحث في المحادثات" value={query} onValueChange={setQuery} />
          {visible.length === 0 ? (
            <p className="px-6 py-8 text-center text-soft">لا نتائج لبحثك «{query.trim()}».</p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
              {visible.map((conversation) => (
                <li key={conversation.id}>
                  <ConversationRow conversation={conversation} isOpen={conversation.id === openId} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function preview({ lastMessage, isSelf }: Conversation): string {
  if (!lastMessage) return "لا رسائل بعد";
  if (lastMessage.deleted) return "حُذفت هذه الرسالة";
  return lastMessage.mine && !isSelf ? `أنت: ${lastMessage.body}` : lastMessage.body;
}

function ConversationRow({ conversation, isOpen }: { conversation: Conversation; isOpen: boolean }) {
  const { id, title, peer, isSelf, lastMessage, unread, activityAt } = conversation;
  return (
    <Link
      href={`/chats/${id}`}
      // The page itself carries no messages, so fetching it ahead makes switching instant.
      prefetch
      aria-current={isOpen ? "page" : undefined}
      className={cx("flex items-center gap-3 rounded-2xl px-2.5 py-2.5 hover:bg-mist", isOpen && "bg-mist")}
    >
      <Avatar name={title} seed={peer.email} isSelf={isSelf} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <bdi className={cx("clip-line flex-1 text-right", unread > 0 ? "font-bold" : "font-semibold")}>{title}</bdi>
          <LocalTime
            iso={activityAt}
            format={formatListStamp}
            className={cx("shrink-0 text-xs", unread > 0 ? "font-semibold text-ink" : "text-soft")}
          />
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <bdi
            className={cx(
              "clip-line flex-1 text-right text-sm",
              unread > 0 && !lastMessage?.deleted ? "font-medium text-ink" : "text-soft",
            )}
          >
            {preview(conversation)}
          </bdi>
          {unread > 0 && (
            <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-apricot px-1.5 text-xs font-bold">
              <span aria-hidden>{unread > 99 ? "+99" : unread}</span>
              <span className="sr-only">
                {countLabel(unread, {
                  one: "رسالة غير مقروءة",
                  two: "رسالتان غير مقروءتين",
                  few: "رسائل غير مقروءة",
                  many: "رسالة غير مقروءة",
                })}
              </span>
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}
