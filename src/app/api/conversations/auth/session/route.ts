import { getCurrentUser } from "@/server/auth";
import { json, publicRoute } from "@/server/route";

/** Lets the sign-in form confirm that the browser really kept the session before moving on. */
export const GET = publicRoute(async () => json({ user: await getCurrentUser() }));
