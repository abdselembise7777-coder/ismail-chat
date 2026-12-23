import { updateProfile } from "@/server/account";
import { asText, json, readJson, userRoute } from "@/server/route";

export const GET = userRoute(async ({ user }) => json(user));

export const PATCH = userRoute(async ({ request, user }) => {
  const input = await readJson(request);
  return json(await updateProfile(user.id, { name: asText(input.name), about: asText(input.about) }));
});
