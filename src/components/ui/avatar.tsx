import { cx } from "./cx";
import { NoteIcon } from "./icons";

const TINTS = ["#bfe5eb", "#ffd0ad", "#f6de8d", "#f5c3c8", "#cee2ac", "#bfd2f0"];

const SIZES = {
  sm: "size-10 text-[1.6rem]",
  md: "size-12 text-[1.95rem]",
  lg: "size-20 text-[3.25rem]",
};

// Arabic letters sit at very different heights: م hangs below the line while ا stands on it. These shifts
// bring each one to the middle of the circle. They were measured from the Rakkas font file, in em.
const SHIFTS: Record<string, number> = {
  ء: -0.16, آ: 0.07, أ: 0.1, إ: -0.13, ئ: 0.05, ب: -0.2, ث: -0.06, ج: -0.31, ح: -0.31, خ: -0.2,
  د: -0.1, ر: -0.18, ز: -0.07, س: -0.09, ض: 0.08, ع: -0.3, غ: -0.2, ق: -0.08, م: -0.29, ن: -0.09,
  ه: -0.12, و: -0.09, ي: -0.09,
};

function tintFor(seed: string): string {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

type AvatarProps = {
  name: string;
  /** Something stable, so a person keeps their colour when their name changes. */
  seed: string;
  size?: keyof typeof SIZES;
  isSelf?: boolean;
};

export function Avatar({ name, seed, size = "md", isSelf }: AvatarProps) {
  const [initial = ""] = name.trim();
  return (
    <span
      aria-hidden
      className={cx(
        "flex shrink-0 select-none items-center justify-center rounded-full font-display leading-none text-ink",
        SIZES[size],
      )}
      style={{ background: isSelf ? "var(--color-apricot)" : tintFor(seed) }}
    >
      {isSelf ? (
        <NoteIcon className="size-[45%]" />
      ) : (
        <span style={{ transform: `translateY(${SHIFTS[initial] ?? 0}em)` }}>{initial.toUpperCase()}</span>
      )}
    </span>
  );
}
