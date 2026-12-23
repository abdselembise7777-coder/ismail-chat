"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cx } from "./cx";
import { EyeIcon, EyeOffIcon } from "./icons";

type TextFieldProps = Omit<ComponentProps<"input">, "onChange" | "value" | "id"> & {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  error?: ReactNode;
  hint?: ReactNode;
  isOptional?: boolean;
  trailing?: ReactNode;
};

export function TextField({
  label,
  value,
  onValueChange,
  error,
  hint,
  isOptional,
  trailing,
  className,
  ...input
}: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {isOptional && <span className="font-normal text-soft"> (اختياري)</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          className={cx(
            "h-12 w-full rounded-xl border bg-white px-4 text-base transition-colors placeholder:text-soft",
            "read-only:border-line read-only:bg-mist read-only:text-soft",
            // The button sits where left-to-right text ends, never over its beginning.
            trailing ? "pr-13" : undefined,
            error ? "border-danger" : "border-edge hover:border-ink",
          )}
          {...input}
        />
        {trailing}
      </div>
      {note && (
        <div id={noteId} className={cx("mt-1.5 text-sm leading-relaxed", error ? "text-danger" : "text-soft")}>
          {note}
        </div>
      )}
    </div>
  );
}

export function PasswordField(props: Omit<TextFieldProps, "type" | "dir" | "trailing">) {
  const [isShown, setIsShown] = useState(false);
  const label = isShown ? "إخفاء كلمة المرور" : "إظهار كلمة المرور";
  return (
    <TextField
      {...props}
      type={isShown ? "text" : "password"}
      dir="ltr"
      autoCapitalize="none"
      spellCheck={false}
      trailing={
        <button
          type="button"
          aria-label={label}
          aria-pressed={isShown}
          title={label}
          onClick={() => setIsShown(!isShown)}
          className="absolute right-1 top-1 inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-soft hover:bg-mist hover:text-ink"
        >
          {isShown ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
        </button>
      }
    />
  );
}

export function EmailField(props: Omit<TextFieldProps, "type" | "dir">) {
  return (
    <TextField
      placeholder="name@example.com"
      {...props}
      type="email"
      dir="ltr"
      inputMode="email"
      autoCapitalize="none"
      spellCheck={false}
    />
  );
}
