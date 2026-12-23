import { readThread, sendMessage } from "@/server/messages";
import { limitCalls } from "@/server/rate-limit";
import { asText, json, readJson, userRoute } from "@/server/route";

type Params = { id: string };

function cursor(value: string | null): number | undefined {
  const parsed = Number(value);
  return value !== null && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

export const GET = userRoute<Params>(async ({ request, user, params }) => {
  const query = request.nextUrl.searchParams;
  return json(
    await readThread(user.id, params.id, {
      before: cursor(query.get("before")),
      since: cursor(query.get("since")),
    }),
  );
});

export const POST = userRoute<Params>(async ({ request, user, params }) => {
  const input = await readJson(request);
  await limitCalls(`send:${user.id}`, 120, 60);
  const message = await sendMessage(user.id, params.id, {
    body: asText(input.body),
    clientId: asText(input.clientId),
  });
  return json(message, { status: 201 });
});
