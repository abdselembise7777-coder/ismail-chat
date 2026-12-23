// The calendar and digits are fixed: plain "ar" gives different results on different devices.
const LOCALE = "ar-u-ca-gregory-nu-latn";
const DAY = 86_400_000;

const time = new Intl.DateTimeFormat(LOCALE, { hour: "numeric", minute: "2-digit" });
const weekday = new Intl.DateTimeFormat(LOCALE, { weekday: "long" });
const dayAndMonth = new Intl.DateTimeFormat(LOCALE, { weekday: "long", day: "numeric", month: "long" });
const fullDate = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "numeric", year: "numeric" });
const plural = new Intl.PluralRules("ar");

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function daysAgo(date: Date): number {
  return Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY);
}

export function formatTime(iso: string): string {
  return time.format(new Date(iso));
}

/** Compact stamp for list rows: the time today, then the day name, then a date. */
export function formatListStamp(iso: string): string {
  const date = new Date(iso);
  const days = daysAgo(date);
  if (days <= 0) return time.format(date);
  if (days === 1) return "أمس";
  return days < 7 ? weekday.format(date) : shortDate.format(date);
}

/** Heading that separates the days inside a conversation. */
export function formatDayHeading(iso: string): string {
  const date = new Date(iso);
  const days = daysAgo(date);
  if (days <= 0) return "اليوم";
  if (days === 1) return "أمس";
  if (days < 7) return weekday.format(date);
  return date.getFullYear() === new Date().getFullYear() ? dayAndMonth.format(date) : fullDate.format(date);
}

export function isSameDay(a: string, b: string): boolean {
  return startOfDay(new Date(a)) === startOfDay(new Date(b));
}

type CountForms = { one: string; two: string; few: string; many: string };

/** Arabic counts change the noun: رسالة، رسالتان، 3 رسائل، 11 رسالة. */
export function countLabel(count: number, forms: CountForms): string {
  if (count === 1) return forms.one;
  if (count === 2) return forms.two;
  return `${count} ${plural.select(count) === "few" ? forms.few : forms.many}`;
}

/** Makes search forgiving: "احمد" finds "أحمد", and "فاطمه" finds "فاطمة". */
export function foldForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();
}
