import { changePassword } from "@/server/account";
import { asText, json, readJson, userRoute } from "@/server/route";

export const POST = userRoute(async ({ request, user }) => {
  const input = await readJson(request);
  await changePassword(user.id, {
    current: asText(input.currentPassword),
    next: asText(input.newPassword),
  });
  return json({ ok: true });
});
