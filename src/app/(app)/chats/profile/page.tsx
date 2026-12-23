import type { Metadata } from "next";
import { ProfileView } from "@/components/messenger/profile-view";

export const metadata: Metadata = { title: "حسابي" };

export default function ProfilePage() {
  return <ProfileView />;
}
