"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { SupportRow } from "@/components/brand/support";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClass } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { EditIcon, PlusIcon } from "@/components/ui/icons";
import { ErrorNotice } from "@/components/ui/notice";
import { WingBars } from "@/components/ui/wing-bars";
import { foldForSearch } from "@/lib/format";
import type { Contact } from "@/lib/types";
import { AddFriendForm } from "./add-friend";
import { useContacts } from "./data";
import { ListHeader, SearchField } from "./panes";
import { useStartConversation } from "./use-start-conversation";

/** Friends come first after signing in. Pressing one opens the conversation right away. */
export function ContactList() {
  const { data: contacts, error, mutate } = useContacts();
  const { id: openId } = useParams<{ id?: string }>();
  const { open, opening, failure } = useStartConversation();
  const [query, setQuery] = useState("");

  const wanted = foldForSearch(query);
  const visible = contacts?.filter(({ name, email }) => foldForSearch(`${name} ${email}`).includes(wanted));
  const hasFriends = contacts !== undefined && contacts.length > 0;

  return (
    <>
      <ListHeader
        title="الأصدقاء"
        action={
          <Link href="/contacts/new" className={buttonClass({ variant: "accent", size: "sm" })}>
            <PlusIcon className="size-5" />
            إضافة صديق
          </Link>
        }
      />
      {hasFriends && <SearchField label="ابحث في الأصدقاء" value={query} onValueChange={setQuery} />}
      {failure && <ErrorNotice error={failure} className="mx-4 mb-2" />}

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-6">
        <SupportRow />
        {!contacts && !error && <RowsSkeleton />}
        {!contacts && error && (
          <ErrorNotice
            error={error}
            className="mx-2 mt-2"
            action={
              <Button variant="quiet" size="sm" onClick={() => void mutate()}>
                إعادة المحاولة
              </Button>
            }
          />
        )}
        {hasFriends && (
          <ul>
            {visible?.map((contact) => (
              <FriendRow
                key={contact.id}
                contact={contact}
                isOpen={contact.id === openId}
                isBusy={opening === contact.email}
                isDisabled={opening !== null}
                onMessage={() => void open(contact.email)}
              />
            ))}
          </ul>
        )}
        {hasFriends && visible?.length === 0 && (
          <p className="px-4 py-8 text-center text-soft">لا نتائج لبحثك «{query.trim()}».</p>
        )}
        {contacts?.length === 0 && (
          <>
            {/* On wide screens the same form is already open beside the list. */}
            <section className="px-2.5 pt-7 md:hidden">
              <h2 className="mb-5 text-lg font-bold">أضف أصدقاءك</h2>
              <AddFriendForm />
            </section>
            <p className="hidden px-4 py-8 text-center text-soft md:block">يظهر أصدقاؤك هنا بعد إضافتهم.</p>
          </>
        )}
      </div>
    </>
  );
}

type FriendRowProps = {
  contact: Contact;
  isOpen: boolean;
  isBusy: boolean;
  isDisabled: boolean;
  onMessage: () => void;
};

function FriendRow({ contact, isOpen, isBusy, isDisabled, onMessage }: FriendRowProps) {
  const details = `/contacts/${contact.id}`;
  const main = "flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2.5 py-2.5";
  return (
    <li className={cx("flex items-center rounded-2xl pe-1 hover:bg-mist", isOpen && "bg-mist")}>
      {contact.registered ? (
        <button type="button" onClick={onMessage} disabled={isDisabled} className={cx(main, "cursor-pointer disabled:cursor-wait")}>
          <ContactSummary contact={contact} />
          {isBusy && <WingBars />}
        </button>
      ) : (
        // There is nobody to write to yet, so this leads to the invitation.
        <Link href={details} prefetch className={main}>
          <ContactSummary contact={contact} />
        </Link>
      )}
      <Link
        href={details}
        prefetch
        aria-label={`بيانات ${contact.name}`}
        title="تعديل أو حذف"
        aria-current={isOpen ? "page" : undefined}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl hover:bg-ink/10"
      >
        <EditIcon className="size-5" />
      </Link>
    </li>
  );
}

/** The inside of a contact row, shared by the list and the "new conversation" page. */
export function ContactSummary({ contact }: { contact: Contact }) {
  return (
    <>
      <Avatar name={contact.name} seed={contact.email} />
      <span className="min-w-0 flex-1">
        <bdi className="clip-line block text-right font-semibold">{contact.name}</bdi>
        <span className="mt-0.5 flex gap-2 text-sm text-soft">
          <bdi className="clip-line">{contact.email}</bdi>
          {!contact.registered && <span className="shrink-0 font-medium text-ink">بلا حساب بعد</span>}
        </span>
      </span>
    </>
  );
}

export function RowsSkeleton() {
  return (
    <div role="status" className="animate-pulse px-2.5">
      <span className="sr-only">جارٍ التحميل</span>
      {[60, 45, 70, 52].map((width) => (
        <div key={width} className="flex items-center gap-3 py-2.5">
          <div className="size-12 shrink-0 rounded-full bg-mist" />
          <div className="flex-1 space-y-2">
            <div className="h-4 rounded bg-mist" style={{ width: `${width}%` }} />
            <div className="h-3 w-4/5 rounded bg-mist" />
          </div>
        </div>
      ))}
    </div>
  );
}
