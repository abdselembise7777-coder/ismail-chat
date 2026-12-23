import type { ReactNode } from "react";
import { ConversationList } from "@/components/messenger/conversation-list";
import { SplitView } from "@/components/messenger/panes";

export default function ChatsLayout({ children }: { children: ReactNode }) {
  return (
    <SplitView label="قائمة المحادثات" list={<ConversationList />}>
      {children}
    </SplitView>
  );
}
