"use client";

import { Button } from "@/components/ui/button";
import { MessagePage } from "./message-page";
import { SupportLine } from "./support";

/** Shown instead of a page when the database cannot be reached while rendering it. */
export function Outage({ message, code }: { message: string; code: string }) {
  return (
    <MessagePage
      title="تعذّر فتح التطبيق"
      action={<Button onClick={() => window.location.reload()}>إعادة المحاولة</Button>}
    >
      <p>{message}</p>
      <p className="mt-2 text-base">
        رمز الخطأ: <bdi className="select-all font-medium">{code}</bdi>
      </p>
      <div className="mt-4 text-base">
        <SupportLine />
      </div>
    </MessagePage>
  );
}
