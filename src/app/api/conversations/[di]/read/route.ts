import { markRead } from "@/server/messages";
import { json, readJson, userRoute } from "@/server/route";

export const POST = userRoute<{ id: string }>(async ({ request, user, params }) => {
  const input = await readJson(request);
  await markRead(user.id, params.id, Number(input.upTo));
  return json({ ok: true });
});
