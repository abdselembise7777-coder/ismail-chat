import type { ReactNode } from "react";
import { Hoopoe } from "./hoopoe";

/** Full-page message for the few moments when there is no app to show. */
export function MessagePage({ title, children, action }: { title: string; children: ReactNode; action: ReactNode }) {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-sky px-6 pt-16 sm:px-14 sm:pt-20">
      <h1 className="font-display text-[clamp(2.75rem,8vw,5rem)] leading-[1.15]">{title}</h1>
      <div className="mt-4 max-w-md text-lg leading-relaxed">{children}</div>
      <div className="mt-8">{action}</div>
      <Hoopoe className="mt-auto w-[min(34rem,100%)] self-end pt-10" />
    </main>
  );
}
