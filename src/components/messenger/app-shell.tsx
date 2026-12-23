"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { SWRConfig } from "swr";
import { LogoMark } from "@/components/brand/logo-mark";
import { useIsOnline } from "@/components/ui/browser-state";
import { cx } from "@/components/ui/cx";
import { ChatIcon, ContactsIcon, ProfileIcon } from "@/components/ui/icons";
import { Toaster } from "@/components/ui/toast";
import { RequestError } from "@/lib/api-client";
import { countLabel } from "@/lib/format";
import { keepSignedIn } from "@/lib/session-client";
import type { Conversation, CurrentUser } from "@/lib/types";
import { KEYS, useConversations, UserContext } from "./data";
import { LiveUpdates } from "./live-updates";

const SECTIONS = [
  { href: "/contacts", label: "الأصدقاء", Icon: ContactsIcon },
  { href: "/chats", label: "المحادثات", Icon: ChatIcon },
  { href: "/profile", label: "حسابي", Icon: ProfileIcon },
];

function isWorthRetrying(error: unknown): boolean {
  return !(error instanceof RequestError) || error.isTemporary;
}

type AppShellProps = { user: CurrentUser; conversations: Conversation[]; children: ReactNode };

/** Everything around the pages: shared data, live updates, navigation and connection status. */
export function AppShell({ user, conversations, children }: AppShellProps) {
  useEffect(keepSignedIn, []);

  return (
    <SWRConfig
      value={{
        fallback: { [KEYS.conversations]: conversations },
        shouldRetryOnError: isWorthRetrying,
        errorRetryInterval: 4_000,
      }}
    >
      <UserContext value={user}>
        <LiveUpdates>
          <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
            <Navigation />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <ConnectionStatus />
              <main className="flex min-h-0 flex-1">{children}</main>
            </div>
          </div>
          <Toaster />
          <UnreadInTitle />
        </LiveUpdates>
      </UserContext>
    </SWRConfig>
  );
}

function useUnreadConversations(): number {
  const { data } = useConversations();
  return data?.filter((conversation) => conversation.unread > 0).length ?? 0;
}

function Navigation() {
  const pathname = usePathname();
  const unread = useUnreadConversations();
  // On a phone, an open conversation or form gets the whole screen.
  const isTopLevel = SECTIONS.some((section) => section.href === pathname);

  return (
    <nav
      aria-label="أقسام التطبيق"
      className={cx(
        "order-last shrink-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]",
        "md:order-first md:w-26 md:overflow-y-auto md:border-0 md:bg-sky",
        !isTopLevel && "max-md:hidden",
      )}
    >
      <LogoMark className="mx-auto mb-5 mt-4 hidden size-14 md:block" />
      <ul className="grid grid-cols-3 md:grid-cols-1 md:gap-2 md:px-1.5">
        {SECTIONS.map(({ href, label, Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          const showsBadge = href === "/chats" && unread > 0;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={pathname === href ? "page" : isActive ? "true" : undefined}
                className="group flex flex-col items-center gap-1 rounded-2xl py-2 text-center text-xs font-medium"
              >
                <span
                  className={cx(
                    "relative flex h-9 w-14 items-center justify-center rounded-full transition-colors",
                    isActive ? "bg-ink text-white" : "group-hover:bg-ink/10",
                  )}
                >
                  <Icon />
                  {showsBadge && (
                    <span className="absolute -top-1 end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-apricot px-1 text-xs font-semibold leading-none text-ink">
                      {unread}
                      <span className="sr-only">
                        {" "}
                        {countLabel(unread, {
                          one: "محادثة غير مقروءة",
                          two: "محادثتان غير مقروءتين",
                          few: "محادثات غير مقروءة",
                          many: "محادثة غير مقروءة",
                        })}
                      </span>
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ConnectionStatus() {
  const isOnline = useIsOnline();
  const { error, mutate, isValidating } = useConversations();
  if (isOnline && !error?.isTemporary) return null;
  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-ink px-4 py-2 text-center text-sm text-white"
    >
      <span>
        {isOnline && error ? error.message : "لا يوجد اتصال بالإنترنت. تُحدَّث المحادثات تلقائياً عند عودته."}{" "}
        {isOnline && error && <bdi className="text-line">({error.code})</bdi>}
      </span>
      {isOnline && (
        <button
          type="button"
          onClick={() => void mutate()}
          disabled={isValidating}
          className="cursor-pointer rounded-md py-1 font-semibold underline underline-offset-4 focus-visible:outline-white disabled:opacity-60"
        >
          {isValidating ? "جارٍ الاتصال" : "إعادة المحاولة"}
        </button>
      )}
    </div>
  );
}

/** Puts the unread count in the browser tab, and keeps it there when a page changes the title. */
function UnreadInTitle() {
  const unread = useUnreadConversations();
  useEffect(() => {
    function apply() {
      const title = document.title.replace(/^\(\d+\) /, "");
      const wanted = unread > 0 ? `(${unread}) ${title}` : title;
      if (document.title !== wanted) document.title = wanted;
    }
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [unread]);
  return null;
}
