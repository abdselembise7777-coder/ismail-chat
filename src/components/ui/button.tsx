import type { ComponentProps } from "react";
import { cx } from "./cx";
import { WingBars } from "./wing-bars";

const VARIANTS = {
  primary: "bg-ink text-white hover:bg-ink-soft",
  accent: "bg-apricot text-ink hover:bg-apricot-strong",
  quiet: "bg-mist text-ink hover:bg-line",
  outline: "border border-edge bg-white text-ink hover:border-ink",
  danger: "bg-danger text-white hover:bg-danger-strong",
  dangerQuiet: "bg-danger-tint text-danger hover:bg-danger hover:text-white",
};

const SIZES = {
  md: "min-h-12 px-5 py-2 text-base",
  sm: "min-h-11 px-4 py-1.5 text-sm",
};

type Style = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES; className?: string };

/** Shared by buttons and by links that look like buttons. */
export function buttonClass({ variant = "primary", size = "md", className }: Style = {}): string {
  return cx(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl text-center font-semibold transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-65",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & Style & { pendingLabel?: string | null };

/** While `pendingLabel` is set the button shows it with a loader and cannot be pressed again. */
export function Button({ variant, size, className, pendingLabel, disabled, children, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || Boolean(pendingLabel)}
      className={buttonClass({ variant, size, className })}
      {...props}
    >
      {pendingLabel ? (
        <>
          <WingBars />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function IconButton({ label, className, type = "button", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink transition-colors hover:bg-mist",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
