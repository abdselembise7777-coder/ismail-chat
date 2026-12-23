import type { Metadata } from "next";
import { AddFriend } from "@/components/messenger/add-friend";

export const metadata: Metadata = { title: "الأصدقاء" };

/** Phones show only the list here. Wide screens have room for the form beside it. */
export default function FriendsPage() {
  return <AddFriend />;
}
