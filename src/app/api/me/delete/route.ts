import { deleteAccount } from "@/server/account";
import { clearSession } from "@/server/auth";
import { asText, json, readJson, userRoute } from "@/server/route";

// A POST because some proxies drop the body of DELETE requests, and the password travels in it.
export const POST = userRoute(async ({ request, user }) => {
  const input = await readJson(request);
  await deleteAccount(user.id, asText(input.password));
  return clearSession(json({ ok: true }), request);
});
