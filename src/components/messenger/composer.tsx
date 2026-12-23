"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { IconButton } from "@/components/ui/button";
import { CheckIcon, CloseIcon, EditIcon, SendIcon } from "@/components/ui/icons";
import { ErrorNotice } from "@/components/ui/notice";
import { WingBars } from "@/components/ui/wing-bars";
import { toRequestError, type RequestError } from "@/lib/api-client";
import type { Message } from "@/lib/types";
import { MESSAGE_MAX, normalizeMessage } from "@/lib/validation";

// Unsent text survives moving between conversations.
const drafts = new Map<string, string>();

function hasMouse(): boolean {
  return window.matchMedia("(pointer: fine)").matches;
}

type ComposerProps = {
  conversationId: string;
  /** The message being changed. Give the composer a new key whenever this changes. */
  editing: Message | null;
  onSend: (body: string) => void;
  onSaveEdit: (body: string) => Promise<void>;
  onCancelEdit: () => void;
  onEditLast: () => void;
};

export function Composer({ conversationId, editing, onSend, onSaveEdit, onCancelEdit, onEditLast }: ComposerProps) {
  const field = useRef<HTMLTextAreaElement>(null);
  const isEditing = editing !== null;
  const [text, setText] = useState(() => editing?.body ?? drafts.get(conversationId) ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<RequestError | null>(null);

  const body = normalizeMessage(text);
  const isTooLong = body.length > MESSAGE_MAX;
  const canSubmit = body.length > 0 && !isTooLong && !isSaving;

  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    const element = field.current;
    // On a phone, focusing would raise the keyboard before the conversation has been read.
    if (!element || (!isEditing && !hasMouse())) return;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  }, [isEditing]);

  function change(value: string) {
    setText(value);
    if (!isEditing) drafts.set(conversationId, value);
  }

  async function submit() {
    if (!canSubmit) return;
    if (!editing) {
      onSend(body);
      change("");
      field.current?.focus();
      return;
    }
    if (body === editing.body) {
      onCancelEdit();
      return;
    }
    setIsSaving(true);
    setFailure(null);
    try {
      await onSaveEdit(body);
    } catch (cause) {
      setFailure(toRequestError(cause));
      setIsSaving(false);
    }
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Escape" && isEditing) {
      event.preventDefault();
      onCancelEdit();
    } else if (event.key === "ArrowUp" && !isEditing && text === "") {
      event.preventDefault();
      onEditLast();
    } else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && hasMouse()) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="shrink-0 border-t border-line bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:px-6"
    >
      <div className="mx-auto max-w-3xl">
        {editing && (
          <div className="mb-2 flex items-center gap-3 ps-2">
            <EditIcon className="size-5 shrink-0 text-sky-deep" />
            <p className="clip-line flex-1 text-sm">
              <span className="font-semibold">تعديل الرسالة:</span> <bdi className="text-soft">{editing.body}</bdi>
            </p>
            <IconButton label="إلغاء التعديل" onClick={onCancelEdit}>
              <CloseIcon className="size-5" />
            </IconButton>
          </div>
        )}
        {failure && <ErrorNotice error={failure} className="mb-3" />}
        <div className="flex items-end gap-2">
          <textarea
            ref={field}
            rows={1}
            // "auto" treats an empty field as left-to-right, which would push the placeholder to the wrong side.
            dir={text ? "auto" : "rtl"}
            value={text}
            onChange={(event) => change(event.target.value)}
            onKeyDown={handleKey}
            aria-label={isEditing ? "نص الرسالة بعد التعديل" : "نص الرسالة"}
            placeholder="اكتب رسالة"
            aria-invalid={isTooLong || undefined}
            className="max-h-40 min-h-12 flex-1 resize-none rounded-3xl bg-mist px-4 py-2.5 text-start leading-7 placeholder:text-soft focus-visible:outline-2 focus-visible:-outline-offset-2"
          />
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label={isEditing ? "حفظ التعديل" : "إرسال"}
            title={isEditing ? "حفظ التعديل" : "إرسال"}
            // Keeps the phone keyboard open between messages.
            onMouseDown={(event) => event.preventDefault()}
            className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full bg-apricot text-ink transition-colors hover:bg-apricot-strong disabled:cursor-default disabled:bg-mist disabled:text-edge"
          >
            {isSaving ? <WingBars /> : isEditing ? <CheckIcon /> : <SendIcon />}
          </button>
        </div>
        {isTooLong && (
          <p role="alert" className="mt-2 ps-2 text-sm text-danger">
            الرسالة أطول من المسموح بمقدار {body.length - MESSAGE_MAX}. اختصرها أو قسّمها.
          </p>
        )}
      </div>
    </form>
  );
}
