"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "@/components/ui/notice";
import { EmailField, TextField } from "@/components/ui/text-field";
import { toRequestError, type RequestError } from "@/lib/api-client";
import { emailError, labelError } from "@/lib/validation";

export type ContactValues = { email: string; label: string };

type ContactFormProps = {
  initial?: ContactValues;
  emailHint?: string;
  submitLabel: string;
  pendingLabel: string;
  /** Rejecting shows the reason in the form. */
  onSubmit: (values: ContactValues) => Promise<void>;
};

/** Email and name of a person, for adding someone, editing them, or starting a conversation. */
export function ContactForm({ initial, emailHint, submitLabel, pendingLabel, onSubmit }: ContactFormProps) {
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState(initial?.email ?? "");
  const [label, setLabel] = useState(initial?.label ?? "");
  const [errors, setErrors] = useState<{ email?: string; label?: string }>({});
  const [failure, setFailure] = useState<RequestError | null>(null);
  const [isPending, setIsPending] = useState(false);

  function focusFirst(fields: object) {
    const [first] = Object.keys(fields);
    const input = first && form.current?.elements.namedItem(first);
    if (input instanceof HTMLElement) input.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const found = { email: emailError(email) ?? undefined, label: labelError(label) ?? undefined };
    setErrors(found);
    if (found.email || found.label) {
      focusFirst(found.email ? { email: true } : { label: true });
      return;
    }
    setIsPending(true);
    try {
      await onSubmit({ email, label });
    } catch (cause) {
      const error = toRequestError(cause);
      setErrors(error.fields);
      focusFirst(error.fields);
      if (Object.keys(error.fields).length === 0 || error.contactId) setFailure(error);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-5">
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
              {failure?.contactId && (
                <Link href={`/contacts/${failure.contactId}`} className="font-semibold underline underline-offset-4">
                  افتح البيانات
                </Link>
              )}
            </>
          )
        }
        hint={emailHint}
        autoComplete="off"
        required
      />
      <TextField
        label="الاسم في قائمتك"
        name="label"
        isOptional
        value={label}
        onValueChange={(value) => {
          setLabel(value);
          setErrors({ ...errors, label: undefined });
        }}
        error={errors.label}
        hint="يظهر لك وحدك. إن تركته فارغاً ظهر اسم الحساب."
        autoComplete="off"
      />
      {failure && !failure.contactId && <ErrorNotice error={failure} />}
      <Button type="submit" className="justify-self-start" pendingLabel={isPending ? pendingLabel : null}>
        {submitLabel}
      </Button>
    </form>
  );
}
