import { cx } from "./cx";

/** Loading indicator: the bars of a hoopoe's wing, beating. */
export function WingBars({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cx("inline-flex h-4 items-center gap-[3px]", className)}>
      {[0, 1, 2, 3].map((bar) => (
        <span
          key={bar}
          className="wing-bar h-full w-[3px] rounded-full bg-current"
          style={{ animationDelay: `${bar * 90}ms` }}
        />
      ))}
    </span>
  );
}
