"use client";

import { Fragment, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { CheckIcon, ClockIcon, CopyIcon, DoubleCheckIcon, EditIcon, TrashIcon, WarningIcon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/button";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { showToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";
import { formatTime } from "@/lib/format";
import type { Message } from "@/lib/types";
import type { Outgoing, ThreadState } from "./thread-store";

type Delivery = "sending" | "failed" | "sent" | "read";

/** One line of the conversation, whether it is stored already or still on its way. */
export type Entry = {
  /** Stays the same when an outgoing message becomes a stored one. */
  key: string;
  mine: boolean;
  body: string;
  createdAt: string;
  isEdited: boolean;
  isDeleted: boolean;
  delivery: Delivery | null;
  message: Message | null;
  outgoing: Outgoing | null;
};

export function toEntries({ messages, outbox }: ThreadState, peerReadUpTo: number): Entry[] {
  return [
    ...messages.map((message): Entry => ({
      key: message.clientId,
      mine: message.mine,
      body: message.body,
      createdAt: message.createdAt,
      isEdited: message.editedAt !== null && !message.deleted,
      isDeleted: message.deleted,
      delivery: !message.mine || message.deleted ? null : message.id <= peerReadUpTo ? "read" : "sent",
      message,
      outgoing: null,
    })),
    ...outbox.map((outgoing): Entry => ({
      key: outgoing.clientId,
      mine: true,
      body: outgoing.body,
      createdAt: outgoing.createdAt,
      isEdited: false,
      isDeleted: false,
      delivery: outgoing.failure ? "failed" : "sending",
      message: null,
      outgoing,
    })),
  ];
}

type MessageBubbleProps = {
  entry: Entry;
  /** Follows another message from the same person, so it sits closer to it. */
  isJoined: boolean;
  isNew: boolean;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
};

export function MessageBubble({ entry, isJoined, isNew, onEdit, onDelete, onRetry, onDiscard }: MessageBubbleProps) {
  const { mine, body, isDeleted, message, outgoing } = entry;
  return (
    <li className={cx("message-row", isJoined ? "mt-1" : "mt-4", isNew && "arrive")}>
      <div className={cx("flex items-center gap-1", mine ? "justify-end" : "justify-start")}>
        {mine && message && !isDeleted && (
          <span className="message-tools">
            <Menu
              label="خيارات الرسالة"
              className="size-9 text-soft"
              items={messageActions(message, onEdit, onDelete)}
            />
          </span>
        )}
        <div
          className={cx(
            "min-w-0 max-w-[min(80%,34rem)] rounded-[1.25rem]",
            mine ? "rounded-ee-md" : "rounded-es-md",
            isDeleted ? "border border-line bg-transparent" : mine ? "bg-apricot-tint" : "bg-white",
          )}
        >
          <div dir="auto" className="relative px-3.5 pb-2 pt-1.5 leading-relaxed">
            <span className={cx("whitespace-pre-wrap [overflow-wrap:anywhere]", isDeleted && "text-sm text-soft")}>
              {isDeleted ? "حُذفت هذه الرسالة" : linkify(body)}
            </span>
            {/* An invisible copy keeps room for the time on the last line of the text. */}
            <span aria-hidden className="invisible ms-3 inline-flex h-4 align-bottom">
              <Stamp entry={entry} />
            </span>
            <span className="absolute bottom-1.5 end-3">
              <Stamp entry={entry} />
            </span>
          </div>
        </div>
        {!mine && !isDeleted && (
          <span className="message-tools">
            <IconButton label="نسخ النص" className="size-9 text-soft hover:bg-ink/10" onClick={() => void copyMessage(body)}>
              <CopyIcon className="size-[1.1rem]" />
            </IconButton>
          </span>
        )}
      </div>
      {outgoing?.failure && (
        <div role="alert" className="mt-1.5 flex flex-wrap items-center justify-end gap-x-4 text-sm">
          <span className="text-danger">لم تُرسل. {outgoing.failure.message}</span>
          <span className="flex gap-4 font-semibold">
            <button type="button" className="cursor-pointer py-1.5 underline underline-offset-4" onClick={() => onRetry(outgoing.clientId)}>
              إعادة الإرسال
            </button>
            <button type="button" className="cursor-pointer py-1.5 underline underline-offset-4" onClick={() => onDiscard(outgoing.clientId)}>
              تجاهلها
            </button>
          </span>
        </div>
      )}
    </li>
  );
}

async function copyMessage(body: string) {
  showToast((await copyText(body)) ? "نُسخ نص الرسالة" : "تعذّر النسخ. حدّد النص وانسخه يدوياً.");
}

function messageActions(message: Message, onEdit: (message: Message) => void, onDelete: (message: Message) => void): MenuItem[] {
  return [
    { label: "نسخ النص", icon: <CopyIcon />, onSelect: () => void copyMessage(message.body) },
    { label: "تعديل", icon: <EditIcon />, onSelect: () => onEdit(message) },
    { label: "حذف", icon: <TrashIcon />, onSelect: () => onDelete(message), isDanger: true },
  ];
}

const DELIVERY: Record<Delivery, { label: string; icon: ReactNode }> = {
  sending: { label: "جارٍ الإرسال", icon: <ClockIcon className="size-3.5" /> },
  failed: { label: "لم تُرسل", icon: <WarningIcon className="size-4 text-danger" /> },
  sent: { label: "أُرسلت", icon: <CheckIcon className="size-4" strokeWidth={2.4} /> },
  read: { label: "قُرئت", icon: <DoubleCheckIcon className="size-4 text-sky-deep" strokeWidth={2.4} /> },
};

function Stamp({ entry }: { entry: Entry }) {
  const delivery = entry.delivery && DELIVERY[entry.delivery];
  return (
    <span dir="rtl" className="inline-flex h-4 select-none items-center gap-1 whitespace-nowrap text-xs leading-none text-soft">
      {entry.isEdited && <span>معدّلة</span>}
      <time dateTime={entry.createdAt}>{formatTime(entry.createdAt)}</time>
      {delivery && (
        <>
          {delivery.icon}
          <span className="sr-only">{delivery.label}</span>
        </>
      )}
    </span>
  );
}

const LINK = /(https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?،؛؟)\]}])/g;

function linkify(text: string): ReactNode {
  // Splitting on a captured pattern puts every link at an odd position.
  return text.split(LINK).map((part, index) =>
    index % 2 === 0 ? (
      <Fragment key={index}>{part}</Fragment>
    ) : (
      <a
        key={index}
        href={part}
        dir="ltr"
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-sky-deep underline underline-offset-4"
      >
        {part}
      </a>
    ),
  );
}
