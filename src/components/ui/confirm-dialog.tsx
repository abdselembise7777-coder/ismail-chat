"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toRequestError, type RequestError } from "@/lib/api-client";
import { Button } from "./button";
import { ErrorNotice } from "./notice";

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  /** Rejecting keeps the dialog open and shows why. */
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

/** Asks before something is removed. Render it only while the question is open. */
export function ConfirmDialog({ title, children, confirmLabel, pendingLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  async function confirm() {
    setIsPending(true);
    setError(null);
    try {
      await onConfirm();
      dialog.current?.close();
    } catch (cause) {
      setError(toRequestError(cause));
      setIsPending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => isPending && event.preventDefault()}
      onClick={(event) => {
        if (event.target === dialog.current && !isPending) dialog.current.close();
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-white p-0 text-ink"
    >
      <div className="p-6">
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>
        <div className="mt-2 text-pretty leading-relaxed text-soft">{children}</div>
        {error && <ErrorNotice error={error} className="mt-4" />}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button variant="danger" onClick={confirm} pendingLabel={isPending ? pendingLabel : null}>
            {confirmLabel}
          </Button>
          <Button variant="quiet" autoFocus onClick={() => dialog.current?.close()} disabled={isPending}>
            إلغاء
          </Button>
        </div>
      </div>
    </dialog>
  );
}
