import type { Metadata } from "next";
import { ChatsHome } from "@/components/messenger/chats-home";

export const metadata: Metadata = { title: "المحادثات" };

export default function ChatsPage() {
  return <ChatsHome />;
}
