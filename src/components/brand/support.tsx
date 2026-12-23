"use client";

import { IconButton } from "@/components/ui/button";
import { CopyIcon, PhoneIcon } from "@/components/ui/icons";
import { showToast } from "@/components/ui/toast";
import { SUPPORT } from "@/lib/brand";
import { copyText } from "@/lib/clipboard";
import { LogoMark } from "./logo-mark";

/** First in the friends list, so people always know whom to ask. */
export function SupportRow() {
  async function copy() {
    showToast((await copyText(SUPPORT.phone)) ? `نُسخ رقم ${SUPPORT.name}` : `الرقم: ${SUPPORT.phone}`);
  }

  return (
    <div className="flex items-center rounded-2xl pe-1 hover:bg-mist">
      <a href={`tel:${SUPPORT.phone}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2.5 py-2.5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sky">
          <LogoMark className="size-9" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{SUPPORT.name}</span>
          <span className="mt-0.5 block text-sm text-soft">
            للمساعدة: <bdi className="font-medium text-ink">{SUPPORT.phone}</bdi>
          </span>
        </span>
        <PhoneIcon className="size-5 shrink-0" />
      </a>
      <IconButton label={`نسخ رقم ${SUPPORT.name}`} onClick={() => void copy()}>
        <CopyIcon className="size-5" />
      </IconButton>
    </div>
  );
}

/** Goes with an error message, for the people who cannot reach the friends list. */
export function SupportLine() {
  return (
    <p>
      إن استمرت المشكلة فاتصل بـ{SUPPORT.name}:{" "}
      <a href={`tel:${SUPPORT.phone}`} className="font-semibold underline underline-offset-4">
        <bdi>{SUPPORT.phone}</bdi>
      </a>
    </p>
  );
}
