"use client";

import { useRef, useState, type FormEvent } from "react";
import { useSWRConfig } from "swr";
import { NameMeter } from "@/components/auth/name-meter";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SignOutIcon } from "@/components/ui/icons";
import { ErrorNotice } from "@/components/ui/notice";
import { EmailField, PasswordField, TextField } from "@/components/ui/text-field";
import { showToast } from "@/components/ui/toast";
import { api, toRequestError, type RequestError } from "@/lib/api-client";
import { endSession } from "@/lib/session-client";
import type { CurrentUser } from "@/lib/types";
import {
  aboutError,
  hasForbiddenNameCharacters,
  nameError,
  newPasswordError,
  PASSWORD_MIN,
} from "@/lib/validation";
import { KEYS, useMe } from "./data";

export function ProfileView() {
  const me = useMe();
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="max-w-xl px-5 pb-16 pt-6 md:px-10 md:pt-10">
        <h1 className="sr-only">حسابي</h1>
        <div className="flex items-center gap-4">
          <Avatar name={me.name} seed={me.email} size="lg" />
          <div className="min-w-0">
            <p className="text-2xl font-bold leading-snug">{me.name}</p>
            <p className="text-soft [overflow-wrap:anywhere]">
              <bdi>{me.email}</bdi>
            </p>
          </div>
        </div>
        <ProfileForm me={me} />
        <PasswordForm />
        <Leave />
      </div>
    </div>
  );
}

type Errors = Record<string, string | undefined>;

/** Runs a save, sorts its errors into fields or a general notice, and focuses the first bad field. */
function useSave() {
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<RequestError | null>(null);
  const [isPending, setIsPending] = useState(false);

  function show(fields: Errors) {
    setErrors(fields);
    const first = Object.keys(fields).find((name) => fields[name]);
    const input = first && form.current?.elements.namedItem(first);
    if (input instanceof HTMLElement) input.focus();
    return first !== undefined;
  }

  async function save(checks: Record<string, string | null>, action: () => Promise<void>) {
    setFailure(null);
    const found = Object.fromEntries(Object.entries(checks).map(([name, message]) => [name, message ?? undefined]));
    if (show(found)) return;
    setIsPending(true);
    try {
      await action();
    } catch (cause) {
      const error = toRequestError(cause);
      if (!show(error.fields)) setFailure(error);
    } finally {
      setIsPending(false);
    }
  }

  return { form, errors, setErrors, failure, isPending, save };
}

function ProfileForm({ me }: { me: CurrentUser }) {
  const { mutate } = useSWRConfig();
  const { form, errors, setErrors, failure, isPending, save } = useSave();
  const [name, setName] = useState(me.name);
  const [about, setAbout] = useState(me.about);

  function submit(event: FormEvent) {
    event.preventDefault();
    void save({ name: nameError(name), about: aboutError(about) }, async () => {
      const updated = await api<CurrentUser>(KEYS.me, { method: "PATCH", body: { name, about } });
      await mutate(KEYS.me, updated, { revalidate: false });
      setName(updated.name);
      setAbout(updated.about);
      showToast("حُفظت بياناتك");
    });
  }

  return (
    <section className="mt-10">
      <h2 className="mb-5 text-lg font-bold">الملف الشخصي</h2>
      <form ref={form} onSubmit={submit} noValidate className="grid gap-5">
        <TextField
          label="الاسم"
          name="name"
          value={name}
          onValueChange={(value) => {
            setName(value);
            setErrors({ ...errors, name: hasForbiddenNameCharacters(value) ? (nameError(value) ?? undefined) : undefined });
          }}
          error={errors.name}
          hint={<NameMeter value={name} />}
          autoComplete="name"
          required
        />
        <TextField
          label="نبذة"
          name="about"
          isOptional
          value={about}
          onValueChange={(value) => {
            setAbout(value);
            setErrors({ ...errors, about: undefined });
          }}
          error={errors.about}
          hint="سطر قصير يراه من يراسلك."
          autoComplete="off"
        />
        <EmailField
          label="البريد الإلكتروني"
          value={me.email}
          onValueChange={() => {}}
          readOnly
          hint="تدخل به ويجدك الناس من خلاله، لذلك لا يمكن تغييره."
        />
        {failure && <ErrorNotice error={failure} />}
        <Button type="submit" className="justify-self-start" pendingLabel={isPending ? "جارٍ الحفظ" : null}>
          حفظ التغييرات
        </Button>
      </form>
    </section>
  );
}

function PasswordForm() {
  const { form, errors, setErrors, failure, isPending, save } = useSave();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const checks = {
      currentPassword: current ? null : "اكتب كلمة المرور الحالية.",
      newPassword: newPasswordError(next),
    };
    void save(checks, async () => {
      await api(`${KEYS.me}/password`, {
        method: "POST",
        body: { currentPassword: current, newPassword: next },
      });
      setCurrent("");
      setNext("");
      showToast("تغيّرت كلمة المرور، وانتهت الجلسات على الأجهزة الأخرى");
    });
  }

  return (
    <section className="mt-10 border-t border-line pt-8">
      <h2 className="mb-5 text-lg font-bold">تغيير كلمة المرور</h2>
      <form ref={form} onSubmit={submit} noValidate className="grid gap-5">
        <PasswordField
          label="كلمة المرور الحالية"
          name="currentPassword"
          value={current}
          onValueChange={(value) => {
            setCurrent(value);
            setErrors({ ...errors, currentPassword: undefined });
          }}
          error={errors.currentPassword}
          autoComplete="current-password"
          required
        />
        <PasswordField
          label="كلمة المرور الجديدة"
          name="newPassword"
          value={next}
          onValueChange={(value) => {
            setNext(value);
            setErrors({ ...errors, newPassword: undefined });
          }}
          error={errors.newPassword}
          hint={`${PASSWORD_MIN} خانات على الأقل`}
          autoComplete="new-password"
          required
        />
        {failure && <ErrorNotice error={failure} />}
        <Button type="submit" className="justify-self-start" pendingLabel={isPending ? "جارٍ التغيير" : null}>
          تغيير كلمة المرور
        </Button>
      </form>
    </section>
  );
}

function Leave() {
  const [isLeaving, setIsLeaving] = useState(false);
  const [failure, setFailure] = useState<RequestError | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [password, setPassword] = useState("");

  async function signOut() {
    setIsLeaving(true);
    setFailure(null);
    try {
      await endSession("/api/auth/logout", {});
    } catch (cause) {
      setFailure(toRequestError(cause));
      setIsLeaving(false);
    }
  }

  return (
    <section className="mt-10 border-t border-line pt-8">
      <h2 className="mb-5 text-lg font-bold">الخروج</h2>
      {failure && <ErrorNotice error={failure} className="mb-4" />}
      <div className="flex flex-wrap gap-3">
        <Button variant="quiet" onClick={() => void signOut()} pendingLabel={isLeaving ? "جارٍ الخروج" : null}>
          <SignOutIcon className="size-5" />
          تسجيل الخروج
        </Button>
        <Button variant="dangerQuiet" onClick={() => setIsDeleting(true)}>
          حذف الحساب
        </Button>
      </div>

      {isDeleting && (
        <ConfirmDialog
          title="حذف الحساب نهائياً؟"
          confirmLabel="حذف حسابي"
          pendingLabel="جارٍ الحذف"
          onConfirm={async () => {
            await endSession(`${KEYS.me}/delete`, { password });
          }}
          onClose={() => {
            setIsDeleting(false);
            setPassword("");
          }}
        >
          <p className="mb-4 text-pretty">
            يُحذف اسمك وبريدك وقائمة أصدقائك. تبقى الرسائل التي أرسلتها عند من راسلتهم باسم «حساب محذوف».
          </p>
          <PasswordField
            label="اكتب كلمة المرور للتأكيد"
            value={password}
            onValueChange={setPassword}
            autoComplete="current-password"
            className="text-ink"
          />
        </ConfirmDialog>
      )}
    </section>
  );
}
