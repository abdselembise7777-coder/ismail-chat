import { clearSession, endCurrentSession } from "@/server/auth";
import { json, publicRoute } from "@/server/route";

export const POST = publicRoute(async ({ request }) => {
  await endCurrentSession();
  return clearSession(json({ ok: true }), request);
});
