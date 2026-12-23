"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClass } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/notice";
import { WingBars } from "@/components/ui/wing-bars";
import { normalizeEmail } from "@/lib/validation";
import { ContactForm, type ContactValues } from "./contact-form";
import { ContactSummary } from "./contact-list";
import { useContacts, useMe } from "./data";
import { InvitePanel } from "./invite-panel";
import { PaneBody, PaneHeader } from "./panes";
import { useStartConversation } from "./use-start-conversation";

const ROW = "flex w-full cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2.5 hover:bg-mist disabled:cursor-wait";

export function NewConversation() {
  const me = useMe();
  const { data: contacts = [] } = useContacts();
  const { start, open, opening, failure } = useStartConversation();
  const [invited, setInvited] = useState<{ email: string; name: string; contactId: string } | null>(null);

  async function submit({ email, label }: ContactValues) {
    const { conversationId, contactId } = await start(email, label);
    if (conversationId || !contactId) return;
    setInvited({ email: normalizeEmail(email), name: label.trim() || normalizeEmail(email), contactId });
  }

  const reachable = contacts.filter((contact) => contact.registered);

  return (
    <>
      <PaneHeader title="محادثة جديدة" backHref="/chats" backLabel="العودة إلى المحادثات" />
      <PaneBody>
        {invited ? (
          <>
            <p className="mb-4 leading-relaxed">أُضيف إلى أصدقائك، لكن لا يوجد حساب بهذا البريد حتى الآن، فلا يمكن فتح المحادثة.</p>
            <InvitePanel name={invited.name} email={invited.email} />
            <div className="mt-5 flex flex-wrap gap-3">
              <Button variant="quiet" onClick={() => setInvited(null)}>
                جرّب بريداً آخر
              </Button>
              <Link href={`/contacts/${invited.contactId}`} className={buttonClass({ variant: "quiet" })}>
                بيانات الصديق
              </Link>
            </div>
          </>
        ) : (
          <ContactForm submitLabel="بدء المحادثة" pendingLabel="جارٍ البحث" onSubmit={submit} />
        )}

        <h3 className="mb-2 mt-10 text-lg font-bold">أو اختر من هنا</h3>
        {failure && <ErrorNotice error={failure} className="mb-3" />}
        <ul className="-mx-2.5">
          <li>
            <button type="button" className={ROW} disabled={opening !== null} onClick={() => void open(me.email)}>
              <Avatar name={me.name} seed={me.email} isSelf />
              <span className="min-w-0 flex-1 text-start">
                <span className="block font-semibold">ملاحظاتي</span>
                <span className="mt-0.5 block text-sm text-soft">راسل نفسك لتحفظ نصاً أو رابطاً</span>
              </span>
              {opening === me.email && <WingBars />}
            </button>
          </li>
          {reachable.map((contact) => (
            <li key={contact.id}>
              <button
                type="button"
                className={ROW}
                disabled={opening !== null}
                onClick={() => void open(contact.email)}
              >
                <ContactSummary contact={contact} />
                {opening === contact.email && <WingBars />}
              </button>
            </li>
          ))}
        </ul>
      </PaneBody>
    </>
  );
}
