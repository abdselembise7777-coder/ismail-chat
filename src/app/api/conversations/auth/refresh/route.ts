import { attachSession, renewSession } from "@/server/auth";
import { json, publicRoute, readJson } from "@/server/route";

/** Called once per visit. It moves the expiry forward, which is what makes a session permanent. */
export const POST = publicRoute(async ({ request }) => {
  const input = await readJson(request);
  const { token, startedInFrame } = await renewSession();
  // A session that began in a frame stays available there, even when it is renewed from its own tab.
  return attachSession(json({ ok: true }), request, token, startedInFrame || input.embedded === true);
});
