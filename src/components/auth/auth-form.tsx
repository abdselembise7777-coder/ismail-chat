"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { SupportLine } from "@/components/brand/support";
import { Button } from "@/components/ui/button";
import { ErrorNotice, InfoNotice } from "@/components/ui/notice";
import { EmailField, PasswordField, TextField } from "@/components/ui/text-field";
import { toRequestError, type RequestError } from "@/lib/api-client";
import { resumeSession, startSession } from "@/lib/session-client";
import { hasSessionToken } from "@/lib/session-token";
import {
  emailError,
  hasForbiddenNameCharacters,
  nameError,
  newPasswordError,
  PASSWORD_MIN,
} from "@/lib/validation";
import { NameMeter } from "./name-meter";

export type AuthMode = "register" | "login";
type FieldErrors = { name?: string; email?: string; password?: string };

type AuthFormProps = {
  initialMode: AuthMode;
  initialEmail: string;
  /** Where to go after signing in. */
  next: string;
  isExpired: boolean;
};

const COPY = {
  register: {
    title: "إنشاء حساب",
    submit: "إنشاء الحساب",
    pending: "جارٍ إنشاء الحساب",
    switchQuestion: "لديك حساب؟",
    switchAction: "سجّل الدخول",
  },
  login: {
    title: "تسجيل الدخول",
    submit: "دخول",
    pending: "جارٍ تسجيل الدخول",
    switchQuestion: "ليس لديك حساب؟",
    switchAction: "أنشئ حساباً",
  },
};

/** The page starts by hiding the form when it finds a kept session. This brings the form back. */
function showForm() {
  delete document.documentElement.dataset.resuming;
}

function withoutEmpty(errors: Record<string, string | null>): FieldErrors {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
}

export function AuthForm({ initialMode, initialEmail, next, isExpired }: AuthFormProps) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<RequestError | null>(null);
  const [progress, setProgress] = useState<"idle" | "sending" | "leaving">("idle");

  const isRegister = mode === "register";
  const copy = COPY[mode];

  useEffect(() => {
    resumeSession().then(
      (isResumed) => (isResumed ? router.replace(next) : showForm()),
      (cause: unknown) => {
        showForm();
        setFailure(toRequestError(cause));
      },
    );
    return showForm;
  }, [next, router]);

  function switchTo(target: AuthMode) {
    setMode(target);
    setErrors({});
    setFailure(null);
  }

  function changeName(value: string) {
    setName(value);
    // Wrong characters are worth flagging right away. Length can wait until the name is finished.
    setErrors({ ...errors, name: hasForbiddenNameCharacters(value) ? (nameError(value) ?? undefined) : undefined });
  }

  function showErrors(fields: FieldErrors) {
    setErrors(fields);
    const [first] = Object.keys(fields);
    const input = first && form.current?.elements.namedItem(first);
    if (input instanceof HTMLElement) input.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const invalid = withoutEmpty(
      isRegister
        ? { name: nameError(name), email: emailError(email), password: newPasswordError(password) }
        : { email: emailError(email), password: password ? null : "اكتب كلمة المرور." },
    );
    showErrors(invalid);
    if (Object.keys(invalid).length > 0) return;

    setProgress("sending");
    try {
      await startSession(isRegister ? "/api/auth/register" : "/api/auth/login", { name, email, password });
      setProgress("leaving");
      // A new page load carries cookies but no headers, so a session kept by this page has to stay in it.
      // Some frames refuse pushState too, so fall back to a plain load.
      if (hasSessionToken()) {
        try {
          router.replace(next);
        } catch {
          window.location.replace(next);
        }
      } else {
        window.location.replace(next);
      }
    } catch (cause) {
      const error = toRequestError(cause);
      setProgress("idle");
      showErrors(error.fields);
      if (Object.keys(error.fields).length === 0) setFailure(error);
    }
  }

  const emailIsTaken = isRegister && errors.email?.includes("مسجّل مسبقاً");

  return (
    <div>
      <h2 className="text-[1.75rem] font-bold leading-tight">{copy.title}</h2>

      {isExpired && !failure && (
        <InfoNotice className="mt-5">انتهت جلستك. سجّل الدخول للمتابعة من حيث توقفت.</InfoNotice>
      )}
      {initialEmail && isRegister && (
        <InfoNotice className="mt-5">أنشئ حسابك بهذا البريد ليجدك من دعاك إلى هنا.</InfoNotice>
      )}

      <form ref={form} onSubmit={submit} noValidate className="mt-6 grid gap-5">
        {isRegister && (
          <TextField
            label="الاسم"
            name="name"
            value={name}
            onValueChange={changeName}
            error={errors.name}
            hint={<NameMeter value={name} />}
            autoComplete="name"
            required
          />
        )}
        <EmailField
          label="البريد الإلكتروني"
          name="email"
          value={email}
          onValueChange={(value) => {
            setEmail(value);
            setErrors({ ...errors, email: undefined });
          }}
          error={
            errors.email && (
              <>
                {errors.email}{" "}
                {emailIsTaken && (
                  <button
                    type="button"
                    onClick={() => switchTo("login")}
                    className="cursor-pointer font-semibold underline underline-offset-4"
                  >
                    سجّل الدخول به
                  </button>
                )}
              </>
            )
          }
          autoComplete={isRegister ? "email" : "username"}
          required
        />
        <PasswordField
          label="كلمة المرور"
          name="password"
          value={password}
          onValueChange={(value) => {
            setPassword(value);
            setErrors({ ...errors, password: undefined });
          }}
          error={errors.password}
          hint={isRegister ? `${PASSWORD_MIN} خانات على الأقل` : undefined}
          autoComplete={isRegister ? "new-password" : "current-password"}
          required
        />

        {failure && <ErrorNotice error={failure} action={<SupportLine />} />}

        <Button
          type="submit"
          className="w-full"
          pendingLabel={
            progress === "sending" ? copy.pending : progress === "leaving" ? "ننقلك إلى أصدقائك" : null
          }
        >
          {copy.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-soft">
        {copy.switchQuestion}{" "}
        <button
          type="button"
          onClick={() => switchTo(isRegister ? "login" : "register")}
          className="cursor-pointer rounded-md px-1 py-2 font-semibold text-ink underline decoration-apricot decoration-2 underline-offset-[6px] hover:decoration-ink"
        >
          {copy.switchAction}
        </button>
      </p>
    </div>
  );
}
