"use client";

import Link from "next/link";
import { Hoopoe } from "@/components/brand/hoopoe";
import { Button, buttonClass } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/notice";
import { useConversations, useMe } from "./data";
import { PaneMessage } from "./panes";
import { useStartConversation } from "./use-start-conversation";

/** First steps for a new account. */
export function NoConversations({ className }: { className?: string }) {
  const me = useMe();
  const { open, opening, failure } = useStartConversation();
  return (
    <PaneMessage
      className={className}
      title="لا محادثات بعد"
      illustration={<Hoopoe className="mb-8 w-64 shrink-0 md:w-[min(24rem,80%)]" />}
      action={
        <>
          <Link href="/chats/new" className={buttonClass()}>
            إضافة محادثة
          </Link>
          <Button variant="outline" onClick={() => void open(me.email)} pendingLabel={opening ? "جارٍ الفتح" : null}>
            راسل نفسك
          </Button>
          {failure && <ErrorNotice error={failure} className="w-full text-start" />}
        </>
      }
    >
      أضف شخصاً ببريده الإلكتروني وابدأ المراسلة، أو راسل نفسك لتحفظ ملاحظاتك.
    </PaneMessage>
  );
}

/** The space beside the list on wide screens, before a conversation is chosen. */
export function ChatsHome() {
  const { data: conversations = [] } = useConversations();
  if (conversations.length === 0) return <NoConversations className="bg-mist" />;
  return (
    <PaneMessage
      className="bg-mist"
      illustration={<Hoopoe className="mb-8 w-[min(24rem,80%)] shrink-0" />}
      title="اختر محادثة لتقرأها هنا"
    />
  );
}
