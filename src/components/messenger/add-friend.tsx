"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { showToast } from "@/components/ui/toast";
import { api } from "@/lib/api-client";
import type { Contact } from "@/lib/types";
import { ContactForm, type ContactValues } from "./contact-form";
import { KEYS } from "./data";
import { PaneBody, PaneHeader } from "./panes";

export function AddFriend() {
  return (
    <>
      <PaneHeader title="إضافة صديق" backHref="/contacts" backLabel="العودة إلى الأصدقاء" />
      <PaneBody>
        <AddFriendForm />
      </PaneBody>
    </>
  );
}

export function AddFriendForm() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [added, setAdded] = useState(0);

  async function add(values: ContactValues) {
    const friend = await api<Contact>(KEYS.contacts, { method: "POST", body: values });
    await mutate(KEYS.contacts);
    // The conversation title may come from the name that was just saved.
    void mutate(KEYS.conversations);
    if (friend.registered) {
      showToast(`أُضيف ${friend.name} إلى أصدقائك`);
      // Empties the form for the next friend.
      setAdded(added + 1);
      router.push("/contacts");
    } else {
      // Their page has the invitation link.
      router.push(`/contacts/${friend.id}`);
    }
  }

  return (
    <ContactForm
      key={added}
      emailHint="البريد الذي سجّل به صديقك في التطبيق."
      submitLabel="إضافة"
      pendingLabel="جارٍ الإضافة"
      onSubmit={add}
    />
  );
}
