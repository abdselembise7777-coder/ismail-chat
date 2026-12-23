import type { Metadata } from "next";
import { AddFriend } from "@/components/messenger/add-friend";

export const metadata: Metadata = { title: "إضافة صديق" };

export default function AddFriendPage() {
  return <AddFriend />;
}
