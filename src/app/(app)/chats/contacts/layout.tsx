import type { ReactNode } from "react";
import { ContactList } from "@/components/messenger/contact-list";
import { SplitView } from "@/components/messenger/panes";

export default function ContactsLayout({ children }: { children: ReactNode }) {
  return (
    <SplitView label="قائمة الأصدقاء" list={<ContactList />}>
      {children}
    </SplitView>
  );
}
