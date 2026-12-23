import { createContact, listContacts } from "@/server/contacts";
import { limitCalls } from "@/server/rate-limit";
import { asText, json, readJson, userRoute } from "@/server/route";

export const GET = userRoute(async ({ user }) => json(await listContacts(user.id)));

export const POST = userRoute(async ({ request, user }) => {
  const input = await readJson(request);
  // Adding a contact reveals whether an email has an account, so bulk lookups are capped.
  await limitCalls(`lookup:${user.id}`, 100, 60 * 60);
  const contact = await createContact(user, { email: asText(input.email), label: asText(input.label) });
  return json(contact, { status: 201 });
});
