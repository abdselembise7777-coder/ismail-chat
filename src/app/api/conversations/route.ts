import { listConversations, startConversation } from "@/server/conversations";
import { limitCalls } from "@/server/rate-limit";
import { asText, json, readJson, userRoute } from "@/server/route";

export const GET = userRoute(async ({ user }) => json(await listConversations(user.id)));

export const POST = userRoute(async ({ request, user }) => {
  const input = await readJson(request);
  await limitCalls(`lookup:${user.id}`, 100, 60 * 60);
  const started = await startConversation(user, { email: asText(input.email), label: asText(input.label) });
  return json(started, { status: 201 });
});
