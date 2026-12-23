"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { Avatar } from "@/components/ui/avatar";
import { useIsPageVisible } from "@/components/ui/browser-state";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cx } from "@/components/ui/cx";
import { ContactsIcon, DownIcon, EditIcon, TrashIcon } from "@/components/ui/icons";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { ErrorNotice } from "@/components/ui/notice";
import { clearToast, showToast } from "@/components/ui/toast";
import { WingBars } from "@/components/ui/wing-bars";
import { api, toRequestError, type RequestError } from "@/lib/api-client";
import { formatDayHeading, isSameDay } from "@/lib/format";
import type { Conversation, Message } from "@/lib/types";
import { Composer } from "./composer";
import { KEYS, useConversation } from "./data";
import { MessageBubble, toEntries, type Entry } from "./message-bubble";
import { BackLink, PaneMessage } from "./panes";
import { forgetThread, useThread, type Thread } from "./thread-store";

const JOIN_WITHIN = 5 * 60_000;
const NEAR_BOTTOM = 80;

export function ConversationView({ id }: { id: string }) {
  const { conversation, failure } = useConversation(id);
  if (conversation) return <OpenConversation conversation={conversation} />;
  if (failure) return <Unavailable error={failure} />;
  return (
    <div className="flex flex-1 flex-col bg-mist">
      <div className="h-18 shrink-0 border-b border-line bg-white" />
      <MessagesSkeleton />
    </div>
  );
}

function Unavailable({ error }: { error: RequestError }) {
  return (
    <PaneMessage
      className="bg-mist"
      title={error.isTemporary ? "تعذّر فتح المحادثة" : "المحادثة غير متاحة"}
      action={
        error.isTemporary ? (
          <Button onClick={() => window.location.reload()}>إعادة المحاولة</Button>
        ) : (
          <Link href="/chats" className={buttonClass()}>
            العودة إلى المحادثات
          </Link>
        )
      }
    >
      {error.message}
    </PaneMessage>
  );
}

function OpenConversation({ conversation }: { conversation: Conversation }) {
  const { id, title, isSelf, peer, unread } = conversation;
  const { mutate } = useSWRConfig();
  const { thread, state } = useThread(id, conversation.rev);
  const isPageVisible = useIsPageVisible();
  const scroller = useRef<HTMLDivElement>(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [editing, setEditing] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState<Message | null>(null);
  // Fixed when the conversation opens, so the "new messages" line does not move while reading.
  const [unreadAfter, setUnreadAfter] = useState(unread > 0 ? conversation.readUpTo : null);
  const [openedAt] = useState(() => Date.now());

  const newestId = state.messages.at(-1)?.id ?? 0;

  // It would sit right on top of the newest message.
  useEffect(clearToast, []);

  useEffect(() => {
    if (!isPageVisible || !isAtBottom || unread === 0 || newestId === 0) return;
    void mutate<Conversation[]>(
      KEYS.conversations,
      (list) =>
        list?.map((item) =>
          item.id === id ? { ...item, unread: 0, readUpTo: Math.max(item.readUpTo, newestId) } : item,
        ),
      { revalidate: false },
    );
    // If this fails, the next refresh reports the messages as unread again and it is retried.
    api(`${KEYS.conversations}/${id}/read`, { method: "POST", body: { upTo: newestId } }).catch(() => {});
  }, [id, isPageVisible, isAtBottom, unread, newestId, mutate]);

  function scrollToBottom() {
    // The list is laid out from the bottom up, so zero is the newest message.
    scroller.current?.scrollTo({ top: 0 });
  }

  function send(body: string) {
    thread.send(body);
    setUnreadAfter(null);
    scrollToBottom();
  }

  const entries = toEntries(state, isSelf ? 0 : conversation.peerReadUpTo);
  const firstUnread =
    unreadAfter === null ? undefined : entries.find((entry) => !entry.mine && (entry.message?.id ?? 0) > unreadAfter);
  const lastOwn = state.messages.findLast((message) => message.mine && !message.deleted);

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-mist">
      <Header conversation={conversation} />

      <div className="relative flex min-h-0 flex-1 flex-col">
        {state.status === "loading" && <MessagesSkeleton />}
        {state.status === "failed" && state.failure && (
          <div className="p-5">
            <ErrorNotice
              error={state.failure}
              className="mx-auto max-w-xl"
              action={
                <Button size="sm" onClick={() => void thread.refresh()}>
                  إعادة المحاولة
                </Button>
              }
            />
          </div>
        )}
        {state.status === "ready" && (
          <div
            ref={scroller}
            onScroll={(event) => setIsAtBottom(Math.abs(event.currentTarget.scrollTop) < NEAR_BOTTOM)}
            className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain"
          >
            <div className="mx-auto w-full max-w-3xl shrink-0 px-3 pb-5 pt-4 md:px-6">
              {state.hasMore && (
                <OlderMessages
                  key={state.messages[0]?.id}
                  isLoading={state.isLoadingOlder}
                  onLoad={() => void thread.loadOlder()}
                />
              )}
              {entries.length === 0 ? (
                <p className="py-6 text-center text-soft">
                  {isSelf ? "اكتب ملاحظة أو احفظ رابطاً. لا يراها أحد غيرك." : `لا رسائل بعد. اكتب أول رسالة إلى ${title}.`}
                </p>
              ) : (
                <MessageList
                  label={`الرسائل مع ${title}`}
                  entries={entries}
                  firstUnread={firstUnread}
                  openedAt={openedAt}
                  thread={thread}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                />
              )}
            </div>
          </div>
        )}
        {!isAtBottom && state.status === "ready" && (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute inset-x-0 bottom-4 mx-auto flex h-11 w-fit cursor-pointer items-center gap-2 rounded-full bg-ink px-3.5 text-sm font-semibold text-white hover:bg-ink-soft"
          >
            <DownIcon className="size-5" />
            {unread > 0 ? "رسائل جديدة" : <span className="sr-only">أحدث الرسائل</span>}
          </button>
        )}
      </div>

      {peer.deleted ? (
        <p className="shrink-0 border-t border-line bg-white px-6 py-5 text-center text-soft">
          حُذف هذا الحساب، فلا يمكن إرسال رسائل جديدة إليه.
        </p>
      ) : (
        <Composer
          key={editing?.id ?? "new"}
          conversationId={id}
          editing={editing}
          onSend={send}
          onSaveEdit={async (body) => {
            if (!editing) return;
            await thread.edit(editing.id, body);
            setEditing(null);
          }}
          onCancelEdit={() => setEditing(null)}
          onEditLast={() => lastOwn && setEditing(lastOwn)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="حذف الرسالة؟"
          confirmLabel="حذف الرسالة"
          pendingLabel="جارٍ الحذف"
          onConfirm={async () => {
            await thread.remove(deleting.id);
            if (editing?.id === deleting.id) setEditing(null);
          }}
          onClose={() => setDeleting(null)}
        >
          {isSelf ? "يُمحى نصها نهائياً." : "يُمحى نصها عندك وعند الطرف الآخر، ولا يمكن التراجع."}
        </ConfirmDialog>
      )}
    </div>
  );
}

type MessageListProps = {
  label: string;
  entries: Entry[];
  firstUnread: Entry | undefined;
  /** Messages newer than this slide in; the ones that were already there do not. */
  openedAt: number;
  thread: Thread;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
};

function MessageList({ label, entries, firstUnread, openedAt, thread, onEdit, onDelete }: MessageListProps) {
  return (
    <div role="log" aria-label={label}>
      <ol>
        {entries.map((entry, index) => {
          const previous = entries[index - 1] as Entry | undefined;
          const startsDay = !previous || !isSameDay(previous.createdAt, entry.createdAt);
          const startsUnread = entry === firstUnread;
          return (
            <Fragment key={entry.key}>
              {startsDay && (
                <li className="mt-6 text-center text-sm font-medium text-soft first:mt-0">
                  {formatDayHeading(entry.createdAt)}
                </li>
              )}
              {startsUnread && (
                <li className="mt-5 flex items-center gap-3 text-sm font-semibold">
                  <span className="h-px flex-1 bg-edge" />
                  رسائل جديدة
                  <span className="h-px flex-1 bg-edge" />
                </li>
              )}
              <MessageBubble
                entry={entry}
                isJoined={!startsDay && !startsUnread && isContinuation(previous, entry)}
                isNew={Date.parse(entry.createdAt) > openedAt}
                onEdit={onEdit}
                onDelete={onDelete}
                onRetry={(clientId) => thread.retry(clientId)}
                onDiscard={(clientId) => thread.discard(clientId)}
              />
            </Fragment>
          );
        })}
      </ol>
    </div>
  );
}

function isContinuation(previous: Entry | undefined, entry: Entry): boolean {
  if (!previous || previous.mine !== entry.mine) return false;
  return Date.parse(entry.createdAt) - Date.parse(previous.createdAt) < JOIN_WITHIN;
}

function Header({ conversation }: { conversation: Conversation }) {
  const { id, title, isSelf, peer, contactId } = conversation;
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [isDeleting, setIsDeleting] = useState(false);

  async function saveContact() {
    try {
      await api(KEYS.contacts, { method: "POST", body: { email: peer.email, label: "" } });
      showToast(`أُضيف ${title} إلى أصدقائك`);
      await Promise.all([mutate(KEYS.contacts), mutate(KEYS.conversations)]);
    } catch (cause) {
      showToast(toRequestError(cause).message);
    }
  }

  const items: MenuItem[] = [];
  if (contactId) {
    items.push({
      label: "بيانات الصديق",
      icon: <EditIcon />,
      onSelect: () => router.push(`/contacts/${contactId}`),
    });
  } else if (!isSelf && !peer.deleted) {
    items.push({ label: "إضافة إلى الأصدقاء", icon: <ContactsIcon />, onSelect: () => void saveContact() });
  }
  items.push({ label: "حذف المحادثة", icon: <TrashIcon />, onSelect: () => setIsDeleting(true), isDanger: true });

  return (
    <header className="flex h-18 shrink-0 items-center gap-2 border-b border-line bg-white px-3 md:px-5">
      <BackLink href="/chats" label="العودة إلى المحادثات" />
      <Avatar name={title} seed={peer.email} size="sm" isSelf={isSelf} />
      <div className="min-w-0 flex-1 ps-1">
        <h2 className="text-lg font-bold leading-snug">
          <bdi className="clip-line block text-right">{title}</bdi>
        </h2>
        <p className="text-sm text-soft">
          <bdi className="clip-line block text-right">
            {isSelf ? "لا يراها أحد غيرك" : peer.about || peer.email}
          </bdi>
        </p>
      </div>
      <Menu label="خيارات المحادثة" items={items} />

      {isDeleting && (
        <ConfirmDialog
          title="حذف المحادثة؟"
          confirmLabel="حذف المحادثة"
          pendingLabel="جارٍ الحذف"
          onConfirm={async () => {
            await api(`${KEYS.conversations}/${id}`, { method: "DELETE" });
            forgetThread(id);
            await mutate<Conversation[]>(
              KEYS.conversations,
              (list) => list?.filter((item) => item.id !== id),
              { revalidate: false },
            );
            router.replace("/chats");
          }}
          onClose={() => setIsDeleting(false)}
        >
          {isSelf
            ? "تُمحى ملاحظاتك كلها نهائياً."
            : `تُحذف الرسائل من عندك فقط، وتبقى نسخة ${title} كما هي. تظهر المحادثة من جديد إن وصلتك منها رسالة.`}
        </ConfirmDialog>
      )}
    </header>
  );
}

/** Loads the previous page when it scrolls into view. It is a button, so it also works by keyboard. */
function OlderMessages({ isLoading, onLoad }: { isLoading: boolean; onLoad: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const load = useEffectEvent(onLoad);
  useEffect(() => {
    if (!button.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) load();
    });
    observer.observe(button.current);
    return () => observer.disconnect();
  }, []);
  return (
    <button
      ref={button}
      type="button"
      onClick={onLoad}
      disabled={isLoading}
      className="mx-auto mb-4 flex h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-semibold hover:bg-ink/5"
    >
      {isLoading ? <WingBars /> : null}
      {isLoading ? "جارٍ التحميل" : "رسائل أقدم"}
    </button>
  );
}

function MessagesSkeleton() {
  return (
    <div role="status" className="mx-auto flex w-full max-w-3xl flex-1 animate-pulse flex-col justify-end gap-3 px-3 pb-6 md:px-6">
      <span className="sr-only">جارٍ تحميل الرسائل</span>
      {[
        { width: "46%", mine: false },
        { width: "62%", mine: false },
        { width: "38%", mine: true },
        { width: "54%", mine: false },
        { width: "44%", mine: true },
      ].map(({ width, mine }) => (
        <div key={width} className={cx("h-11 rounded-[1.25rem] bg-line/60", mine && "self-end")} style={{ width }} />
      ))}
    </div>
  );
}
