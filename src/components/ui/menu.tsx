"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./cx";
import { MoreIcon } from "./icons";

export type MenuItem = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  isDanger?: boolean;
};

const ITEM_HEIGHT = 44;
const PADDING = 6;
const WIDTH = 208;
const EDGE = 8;

/** A "more" button with a small menu. It opens in the browser's top layer, so nothing can clip it. */
export function Menu({ label, items, className }: { label: string; items: MenuItem[]; className?: string }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => list.current?.hidePopover();
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [isOpen]);

  function place() {
    const button = trigger.current?.getBoundingClientRect();
    const menu = list.current;
    if (!button || !menu) return;
    const height = items.length * ITEM_HEIGHT + PADDING * 2;
    const hasRoomBelow = button.bottom + height + EDGE < window.innerHeight;
    const top = hasRoomBelow ? button.bottom + 4 : Math.max(EDGE, button.top - height - 4);
    const opensRight = button.left + button.width / 2 < window.innerWidth / 2;
    const left = opensRight ? button.left : button.right - WIDTH;
    menu.style.top = `${top}px`;
    menu.style.left = `${Math.min(Math.max(EDGE, left), window.innerWidth - WIDTH - EDGE)}px`;
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const options = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const current = options.findIndex((option) => option === document.activeElement);
    const targets: Record<string, number> = {
      ArrowDown: (current + 1) % options.length,
      ArrowUp: (current - 1 + options.length) % options.length,
      Home: 0,
      End: options.length - 1,
    };
    if (event.key === "Tab") list.current?.hidePopover();
    if (!(event.key in targets)) return;
    event.preventDefault();
    options[targets[event.key]].focus();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={label}
        className={cx(
          "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-ink/10",
          className ?? "size-11 text-ink",
        )}
      >
        <MoreIcon className="size-5" />
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onBeforeToggle={(event) => event.newState === "open" && place()}
        onToggle={(event) => {
          setIsOpen(event.newState === "open");
          if (event.newState === "open") list.current?.querySelector("button")?.focus();
        }}
        onKeyDown={moveFocus}
        className="fixed inset-auto m-0 rounded-2xl border border-line bg-white text-ink shadow-[0_12px_32px_rgb(18_24_26/0.18)]"
        style={{ width: WIDTH, padding: PADDING }}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onClick={() => {
              // Closing first puts focus back on the trigger, so dialogs can return it there later.
              list.current?.hidePopover();
              item.onSelect();
            }}
            className={cx(
              "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-start text-[0.95rem] hover:bg-mist focus-visible:outline-offset-[-3px]",
              item.isDanger && "text-danger hover:bg-danger-tint",
            )}
            style={{ height: ITEM_HEIGHT }}
          >
            <span className="shrink-0 [&_svg]:size-5">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </div>
    </>
  );
}
