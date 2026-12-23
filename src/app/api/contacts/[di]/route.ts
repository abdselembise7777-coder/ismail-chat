import { deleteContact, getContact, updateContact } from "@/server/contacts";
import { limitCalls } from "@/server/rate-limit";
import { asText, json, readJson, userRoute } from "@/server/route";

type Params = { id: string };

export const GET = userRoute<Params>(async ({ user, params }) => json(await getContact(user.id, params.id)));

export const PATCH = userRoute<Params>(async ({ request, user, params }) => {
  const input = await readJson(request);
  await limitCalls(`lookup:${user.id}`, 100, 60 * 60);
  return json(
    await updateContact(user, params.id, { email: asText(input.email), label: asText(input.label) }),
  );
});

export const DELETE = userRoute<Params>(async ({ user, params }) => {
  await deleteContact(user.id, params.id);
  return json({ ok: true });
});
