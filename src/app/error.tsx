"use client";

import { useEffect } from "react";
import { Outage } from "@/components/brand/outage";

export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Outage
      message="حدث خطأ غير متوقع أثناء عرض الصفحة. أعد المحاولة، فإن تكرر فأرسل رمز الخطأ لمن يدير التطبيق."
      code={error.digest ?? "PAGE_ERROR"}
    />
  );
}
