import { cx } from "@/components/ui/cx";
import { countArabicLetters, NAME_MIN_LETTERS } from "@/lib/validation";

function remaining(letters: number): string {
  if (letters === 1) return "بقي حرف واحد";
  if (letters === 2) return "بقي حرفان";
  return `بقي ${letters} أحرف`;
}

/** Eight bars, like the ones on the hoopoe's wing. One fills with every Arabic letter typed. */
export function NameMeter({ value }: { value: string }) {
  const letters = Math.min(countArabicLetters(value), NAME_MIN_LETTERS);
  const isComplete = letters === NAME_MIN_LETTERS;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span aria-hidden className="flex gap-1">
        {Array.from({ length: NAME_MIN_LETTERS }, (_, index) => (
          <span
            key={index}
            className={cx(
              "h-3.5 w-1.5 rounded-full transition-colors",
              index < letters ? (isComplete ? "bg-sky-deep" : "bg-ink") : "bg-line",
            )}
          />
        ))}
      </span>
      {letters === 0 && `${NAME_MIN_LETTERS} أحرف عربية على الأقل، بلا أرقام أو رموز`}
      {letters > 0 && !isComplete && remaining(NAME_MIN_LETTERS - letters)}
      {isComplete && "الاسم مناسب"}
    </span>
  );
}
