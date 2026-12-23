"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { BackIcon, SearchIcon } from "@/components/ui/icons";

/** A list with its details beside it. On a phone only one of the two is on screen. */
export function SplitView({ label, list, children }: { label: string; list: ReactNode; children: ReactNode }) {
  const isListOnly = useSelectedLayoutSegment() === null;
  return (
    <>
      <section
        aria-label={label}
        className={cx(
          "flex min-h-0 w-full flex-col border-line md:w-80 md:shrink-0 md:border-e lg:w-96",
          !isListOnly && "max-md:hidden",
        )}
      >
        {list}
      </section>
      <div className={cx("min-h-0 min-w-0 flex-1 flex-col", isListOnly ? "hidden md:flex" : "flex")}>
        {children}
      </div>
    </>
  );
}

export function ListHeader({ title, action }: { title: string; action: ReactNode }) {
  return (
    <header className="flex min-h-18 shrink-0 items-center justify-between gap-3 px-4 pt-1">
      <h1 className="text-2xl font-bold">{title}</h1>
      {action}
    </header>
  );
}

export function SearchField({ label, value, onValueChange }: { label: string; value: string; onValueChange: (value: string) => void }) {
  return (
    <div className="relative mx-4 mb-2 shrink-0">
      <SearchIcon className="pointer-events-none absolute start-3.5 top-3 size-5 text-soft" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        className="h-11 w-full rounded-xl bg-mist pe-3 ps-11 text-base placeholder:text-soft"
      />
    </div>
  );
}

/** Title bar for the details side, with a way back to the list on phones. */
export function PaneHeader({ title, backHref, backLabel }: { title: string; backHref: string; backLabel: string }) {
  return (
    <header className="flex h-18 shrink-0 items-center gap-1 border-b border-line px-3 md:px-8">
      <BackLink href={backHref} label={backLabel} />
      <h2 className="text-xl font-bold">{title}</h2>
    </header>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-mist md:hidden"
    >
      <BackIcon />
    </Link>
  );
}

/** Scrolling column for forms. */
export function PaneBody({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="max-w-xl px-5 pb-16 pt-7 md:px-8">{children}</div>
    </div>
  );
}

/** Explains an empty or unavailable area and offers the next step. */
export function PaneMessage({
  title,
  children,
  action,
  illustration,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  illustration?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-1 flex-col items-center justify-center-safe overflow-y-auto px-6 py-10 text-center", className)}>
      {illustration}
      <p className="text-xl font-bold">{title}</p>
      {children && <div className="mt-2 max-w-sm text-pretty leading-relaxed text-soft">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
