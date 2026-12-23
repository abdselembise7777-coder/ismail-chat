"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False on the server and during hydration, so text that depends on the device can wait. */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

function onConnectionChange(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function useIsOnline(): boolean {
  return useSyncExternalStore(
    onConnectionChange,
    () => navigator.onLine,
    () => true,
  );
}

function onVisibilityChange(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}

export function useIsPageVisible(): boolean {
  return useSyncExternalStore(
    onVisibilityChange,
    () => document.visibilityState === "visible",
    () => false,
  );
}

/** Times are shown in the reader's own time zone, which the server does not know. */
export function LocalTime({
  iso,
  format,
  className,
}: {
  iso: string;
  format: (iso: string) => string;
  className?: string;
}) {
  const isHydrated = useIsHydrated();
  return (
    <time dateTime={iso} className={className}>
      {isHydrated ? format(iso) : "\u00a0"}
    </time>
  );
}
