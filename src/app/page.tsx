import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthForm, type AuthMode } from "@/components/auth/auth-form";
import { Hoopoe } from "@/components/brand/hoopoe";
import { LogoMark } from "@/components/brand/logo-mark";
import { Outage } from "@/components/brand/outage";
import { WingBars } from "@/components/ui/wing-bars";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";
import { RETURNING_COOKIE, safeNextPath, SESSION_STORAGE_KEY } from "@/lib/session-cookie";
import type { CurrentUser } from "@/lib/types";
import { getCurrentUser } from "@/server/auth";
import { databaseFailure } from "@/server/errors";

// Runs before anything is painted. A page that kept its own session is about to use it, so it should not
// show a sign-in form first.
const HIDE_FORM_WHEN_RESUMING = `try{if(localStorage.getItem("${SESSION_STORAGE_KEY}"))document.documentElement.dataset.resuming=""}catch{}`;

/** Invitations link to this page, so it carries the card shown by WhatsApp and similar apps. */
export async function generateMetadata(): Promise<Metadata> {
  const request = await headers();
  const host = request.get("x-forwarded-host") ?? request.get("host") ?? "localhost:3000";
  const protocol = request.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  return {
    metadataBase: URL.parse(`${protocol}://${host}`),
    title: { absolute: `${APP_NAME} · تسجيل الدخول` },
    openGraph: { type: "website", siteName: APP_NAME, title: APP_NAME, description: APP_DESCRIPTION, locale: "ar" },
  };
}

export default async function SignInPage({ searchParams }: PageProps<"/">) {
  const query = await searchParams;
  const next = safeNextPath(query.next);

  let user: CurrentUser | null;
  try {
    user = await getCurrentUser();
  } catch (error) {
    const outage = databaseFailure(error);
    if (!outage) throw error;
    return <Outage message={outage.message} code={outage.code} />;
  }
  if (user) redirect(next);

  const isExpired = query.expired === "1";
  const invitedEmail = typeof query.email === "string" ? query.email.slice(0, 254) : "";
  const isReturning = (await cookies()).has(RETURNING_COOKIE);
  const prefersLogin = query.mode === "login" || isExpired || isReturning;
  const mode: AuthMode = prefersLogin && !invitedEmail ? "login" : "register";

  return (
    <main className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(30rem,1fr)]">
      <section className="relative z-10 shrink-0 bg-sky">
        <div className="relative h-52 overflow-hidden px-6 pt-5 lg:sticky lg:top-0 lg:h-dvh lg:overflow-visible lg:px-14 lg:pt-12">
          <p className="flex items-center gap-2 lg:gap-3">
            <LogoMark className="size-11 lg:size-16" />
            <span className="font-display text-[2.25rem] leading-none lg:text-[3.25rem]">{APP_NAME}</span>
          </p>
          <h1 className="mt-4 font-display text-[1.9rem] leading-[1.2] lg:mt-10 lg:text-[clamp(3.75rem,min(6.6vw,12vh),7rem)] lg:leading-[1.12]">
            راسل من تعرف،
            <br />
            بلا رقم هاتف
          </h1>
          <Hoopoe
            frame="bust"
            className="absolute bottom-0 end-1 aspect-[500/330] h-[min(42vw,11rem)] lg:hidden"
          />
          {/* The letter reaches over the edge, towards the form it is delivered to. */}
          <Hoopoe className="absolute -end-4 bottom-0 hidden aspect-[640/502] h-[min(58vh,42vw)] lg:block xl:-end-[5vw]" />
        </div>
      </section>

      <section className="flex flex-1 justify-center bg-white px-6 pb-12 pt-8 lg:items-center lg:py-12">
        <script dangerouslySetInnerHTML={{ __html: HIDE_FORM_WHEN_RESUMING }} />
        <p role="status" className="resuming-note items-center justify-center gap-3 font-semibold">
          <WingBars />
          ننقلك إلى أصدقائك
        </p>
        <div className="sign-in-form w-full max-w-sm">
          <AuthForm initialMode={mode} initialEmail={invitedEmail} next={next} isExpired={isExpired} />
        </div>
      </section>
    </main>
  );
}
