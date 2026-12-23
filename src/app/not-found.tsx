import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/brand/message-page";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "الصفحة غير موجودة" };

export default function NotFound() {
  return (
    <MessagePage
      title="لا شيء هنا"
      action={
        <Link href="/" className={buttonClass()}>
          العودة إلى البداية
        </Link>
      }
    >
      <p>الرابط غير صحيح، أو أن الصفحة نُقلت.</p>
    </MessagePage>
  );
}
