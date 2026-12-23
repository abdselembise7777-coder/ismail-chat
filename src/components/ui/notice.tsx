import type { ReactNode } from "react";
import type { RequestError } from "@/lib/api-client";
import { cx } from "./cx";
import { WarningIcon } from "./icons";

/** A failed action, in words. The short code is there to be quoted when asking for help. */
export function ErrorNotice({ error, action, className }: { error: RequestError; action?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cx("flex gap-3 rounded-xl bg-danger-tint px-4 py-3 text-sm leading-relaxed", className)}>
      <WarningIcon className="mt-0.5 size-5 shrink-0 text-danger" />
      <div className="min-w-0">
        <p className="font-medium text-danger-strong">{error.message}</p>
        {error.isTemporary && (
          <p className="mt-0.5 text-soft">
            رمز الخطأ: <bdi className="select-all">{error.code}</bdi>
          </p>
        )}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}

export function InfoNotice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={cx("rounded-xl bg-mist px-4 py-3 text-sm leading-relaxed", className)}>
      {children}
    </div>
  );
}
