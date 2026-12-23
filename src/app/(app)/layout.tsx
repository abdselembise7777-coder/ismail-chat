import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Outage } from "@/components/brand/outage";
import { AppShell } from "@/components/messenger/app-shell";
import { getCurrentUser } from "@/server/auth";
import { listConversations } from "@/server/conversations";
import { databaseFailure } from "@/server/errors";

async function load() {
  try {
    const user = await getCurrentUser();
    return { user, conversations: user ? await listConversations(user.id) : [] };
  } catch (error) {
    const outage = databaseFailure(error);
    if (!outage) throw error;
    return { outage };
  }
}

/** Every page in here needs a valid session. The data itself is checked again by the API. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { user, conversations, outage } = await load();
  if (outage) return <Outage message={outage.message} code={outage.code} />;
  if (!user) redirect("/?expired=1");
  return (
    <AppShell user={user} conversations={conversations}>
      {children}
    </AppShell>
  );
}
