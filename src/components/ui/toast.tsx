"use client";

import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string };

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const listeners = new Set<() => void>();

function publish(toast: Toast | null) {
  current = toast;
  for (const listener of listeners) listener();
}

/** Confirms something small that has no visible result of its own, such as copying. */
export function showToast(text: string) {
  clearTimeout(timer);
  publish({ id: nextId++, text });
  timer = setTimeout(() => publish(null), 3500);
}

/** For pages where a message left over from the previous one would cover something. */
export function clearToast() {
  clearTimeout(timer);
  publish(null);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function Toaster() {
  const toast = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center"
    >
      {toast && (
        <p key={toast.id} className="arrive rounded-xl bg-ink px-5 py-3 text-sm font-medium text-white">
          {toast.text}
        </p>
      )}
    </div>
  );
}
