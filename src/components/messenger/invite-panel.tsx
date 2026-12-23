"use client";

import { useIsHydrated } from "@/components/ui/browser-state";
import { Button } from "@/components/ui/button";
import { CopyIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/toast";
import { copyText } from "@/lib/clipboard";

/** For a saved contact without an account: a sign-up link with their email already filled in. */
export function InvitePanel({ name, email }: { name: string; email: string }) {
  const isHydrated = useIsHydrated();
  const link = isHydrated ? `${window.location.origin}/?email=${encodeURIComponent(email)}` : "";

  async function copy() {
    showToast((await copyText(link)) ? "نُسخ رابط الدعوة" : "تعذّر النسخ. حدّد الرابط وانسخه يدوياً.");
  }

  return (
    <div role="status" className="rounded-2xl bg-mist p-5">
      <p className="font-bold">
        بانتظار انضمام <bdi>{name}</bdi>
      </p>
      <p className="mt-1 leading-relaxed text-soft [overflow-wrap:anywhere]">
        أرسل رابط الدعوة هذا. بعد التسجيل بالبريد <bdi className="text-ink">{email}</bdi> تُفتح المراسلة بينكما.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input
          readOnly
          dir="ltr"
          value={link}
          aria-label="رابط الدعوة"
          onFocus={(event) => event.target.select()}
          className="h-11 min-w-48 flex-1 rounded-xl border border-edge bg-white px-3 text-sm"
        />
        <Button size="sm" onClick={() => void copy()}>
          <CopyIcon className="size-5" />
          نسخ الرابط
        </Button>
      </div>
    </div>
  );
}
