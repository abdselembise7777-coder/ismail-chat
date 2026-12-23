/** Rules shared by the forms and the API. Each check returns a message to show, or null when valid. */

export const NAME_MIN_LETTERS = 8;
export const NAME_MAX_LETTERS = 40;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const LABEL_MAX = 60;
export const ABOUT_MAX = 120;
export const MESSAGE_MAX = 4000;

// The Arabic alphabet with its hamza forms. Digits, diacritics and the tatweel stretch are left out.
const ARABIC_LETTER = "\\u0621-\\u063A\\u0641-\\u064A";
const ARABIC_LETTERS = new RegExp(`[${ARABIC_LETTER}]`, "g");
const NOT_ALLOWED_IN_NAME = new RegExp(`[^${ARABIC_LETTER}\\s]`);

// Text copied from other apps often carries invisible direction marks.
const INVISIBLE_MARKS = /[\u200b-\u200f\u061c\u202a-\u202e\u2066-\u2069\ufeff]/g;

const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function normalizeName(value: string): string {
  return value.normalize("NFC").replace(INVISIBLE_MARKS, "").trim().replace(/\s+/g, " ");
}

export function countArabicLetters(value: string): number {
  return normalizeName(value).match(ARABIC_LETTERS)?.length ?? 0;
}

export function hasForbiddenNameCharacters(value: string): boolean {
  return NOT_ALLOWED_IN_NAME.test(normalizeName(value));
}

function lettersWritten(count: number): string {
  if (count === 1) return "حرفاً واحداً";
  if (count === 2) return "حرفين";
  return `${count} أحرف`;
}

export function nameError(value: string): string | null {
  if (!normalizeName(value)) return "اكتب اسمك.";
  if (hasForbiddenNameCharacters(value)) {
    return "الاسم يقبل الحروف العربية فقط، بلا أرقام أو رموز أو حروف إنجليزية.";
  }
  const letters = countArabicLetters(value);
  if (letters < NAME_MIN_LETTERS) {
    return `الاسم قصير: كتبت ${lettersWritten(letters)}، والمطلوب ${NAME_MIN_LETTERS} على الأقل.`;
  }
  if (letters > NAME_MAX_LETTERS) return `الاسم طويل. الحد الأقصى ${NAME_MAX_LETTERS} حرفاً.`;
  return null;
}

export function normalizeEmail(value: string): string {
  return value.replace(INVISIBLE_MARKS, "").trim().toLowerCase();
}

export function emailError(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email) return "اكتب البريد الإلكتروني.";
  if (email.length > 254 || !EMAIL.test(email)) {
    return "صيغة البريد غير صحيحة. مثال: name@example.com";
  }
  return null;
}

export function newPasswordError(value: string): string | null {
  if (!value) return "اكتب كلمة المرور.";
  if (value.length < PASSWORD_MIN) return `كلمة المرور قصيرة. المطلوب ${PASSWORD_MIN} خانات على الأقل.`;
  if (value.length > PASSWORD_MAX) return `كلمة المرور طويلة. الحد الأقصى ${PASSWORD_MAX} خانة.`;
  return null;
}

export function normalizeLine(value: string): string {
  return value.replace(INVISIBLE_MARKS, "").trim().replace(/\s+/g, " ");
}

export function labelError(value: string): string | null {
  return normalizeLine(value).length > LABEL_MAX ? `الاسم طويل. الحد الأقصى ${LABEL_MAX} حرفاً.` : null;
}

export function aboutError(value: string): string | null {
  return normalizeLine(value).length > ABOUT_MAX ? `النبذة طويلة. الحد الأقصى ${ABOUT_MAX} حرفاً.` : null;
}

export function normalizeMessage(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

export function messageError(value: string): string | null {
  const body = normalizeMessage(value);
  if (!body) return "اكتب رسالة أولاً.";
  if (body.length > MESSAGE_MAX) return `الرسالة طويلة. الحد الأقصى ${MESSAGE_MAX} حرف.`;
  return null;
}
