export const SESSION_COOKIE = "hudhud_session";

/** Remembers that this browser has signed in before, so it opens on the sign-in form. */
export const RETURNING_COOKIE = "hudhud_returning";

/** Where the browser refuses cookies, the page keeps the session under this key and sends it in this header. */
export const SESSION_STORAGE_KEY = "hudhud_session";
export const SESSION_HEADER = "x-hudhud-session";

/** The first page after signing in. */
export const HOME_PATH = "/contacts";

const PRIVATE_PATHS = ["/contacts", "/chats", "/profile"];

/** Only paths inside the app are allowed, so a crafted link cannot send people elsewhere. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return HOME_PATH;
  const isPrivatePath = PRIVATE_PATHS.some((path) => value === path || value.startsWith(`${path}/`));
  return isPrivatePath && !value.includes("..") ? value : HOME_PATH;
}
