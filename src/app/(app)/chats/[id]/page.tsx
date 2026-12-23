import type { Metadata } from "next";
import { ConversationView } from "@/components/messenger/conversation-view";

export const metadata: Metadata = { title: "محادثة" };

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ConversationView key={id} id={id} />;
}
