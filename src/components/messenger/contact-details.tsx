"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ChatIcon, TrashIcon } from "@/components/ui/icons";
import { ErrorNotice } from "@/components/ui/notice";
import { showToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import type { Contact } from "@/lib/types";
import { ContactForm } from "./contact-form";
import { RowsSkeleton } from "./contact-list";
import { KEYS, useContact } from "./data";
import { InvitePanel } from "./invite-panel";
import { PaneBody, PaneHeader, PaneMessage } from "./panes";
import { useStartConversation } from "./use-start-conversation";

export function ContactDetails({ id }: { id: string }) {
  const { data: contact, error, mutate } = useContact(id);

  if (!contact && error) {
    return (
      <PaneMessage
        title={error.isTemporary ? "تعذّر فتح البيانات" : "الصفحة غير متاحة"}
        action={
          error.isTemporary ? (
            <Button onClick={() => void mutate()}>إعادة المحاولة</Button>
          ) : (
            <Link href="/contacts" className={buttonClass()}>
              العودة إلى الأصدقاء
            </Link>
          )
        }
      >
        {error.message}
      </PaneMessage>
    );
  }

  return (
    <>
      <PaneHeader title="بيانات الصديق" backHref="/contacts" backLabel="العودة إلى الأصدقاء" />
      <PaneBody>{contact ? <Details contact={contact} /> : <RowsSkeleton />}</PaneBody>
    </>
  );
}

function Details({ contact }: { contact: Contact }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { open, opening, failure } = useStartConversation();
  const [isDeleting, setIsDeleting] = useState(false);
  const path = `${KEYS.contacts}/${contact.id}`;

  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar name={contact.name} seed={contact.email} size="lg" />
        <div className="min-w-0">
          <p className="text-2xl font-bold leading-snug [overflow-wrap:anywhere]">
            <bdi>{contact.name}</bdi>
          </p>
          <p className="text-soft [overflow-wrap:anywhere]">
            <bdi>{contact.email}</bdi>
          </p>
          {contact.about && <p className="mt-1 leading-relaxed">{contact.about}</p>}
        </div>
      </div>

      <div className="mt-6">
        {contact.registered ? (
          <Button onClick={() => void open(contact.email)} pendingLabel={opening ? "جارٍ الفتح" : null}>
            <ChatIcon className="size-5" />
            مراسلة
          </Button>
        ) : (
          <InvitePanel name={contact.name} email={contact.email} />
        )}
        {failure && <ErrorNotice error={failure} className="mt-4" />}
      </div>

      <h3 className="mb-4 mt-10 text-lg font-bold">تعديل البيانات</h3>
      <ContactForm
        key={contact.id}
        initial={{ email: contact.email, label: contact.label }}
        submitLabel="حفظ التغييرات"
        pendingLabel="جارٍ الحفظ"
        onSubmit={async (values) => {
          const updated = await api<Contact>(path, { method: "PATCH", body: values });
          await mutate(path, updated, { revalidate: false });
          await Promise.all([mutate(KEYS.contacts), mutate(KEYS.conversations)]);
          showToast("حُفظت التغييرات");
        }}
      />

      <div className="mt-10 border-t border-line pt-6">
        <Button variant="dangerQuiet" onClick={() => setIsDeleting(true)}>
          <TrashIcon className="size-5" />
          حذف من الأصدقاء
        </Button>
      </div>

      {isDeleting && (
        <ConfirmDialog
          title={`حذف ${contact.name} من أصدقائك؟`}
          confirmLabel="حذف من الأصدقاء"
          pendingLabel="جارٍ الحذف"
          onConfirm={async () => {
            await api(path, { method: "DELETE" });
            router.replace("/contacts");
            await mutate<Contact[]>(
              KEYS.contacts,
              (list) => list?.filter((item) => item.id !== contact.id),
              { revalidate: false },
            );
            void mutate(KEYS.conversations);
            showToast(`حُذف ${contact.name} من أصدقائك`);
          }}
          onClose={() => setIsDeleting(false)}
        >
          يُحذف الاسم من قائمتك فقط. إن كانت بينكما محادثة فستبقى كما هي.
        </ConfirmDialog>
      )}
    </>
  );
}
