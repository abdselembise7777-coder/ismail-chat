import { register } from "@/server/account";
import { clientAddress } from "@/server/rate-limit";
import { asText, publicRoute, readJson } from "@/server/route";
import { answerWithSession } from "@/server/sign-in";

export const POST = publicRoute(async ({ request }) => {
  const input = await readJson(request);
  const user = await register({
    name: asText(input.name),
    email: asText(input.email),
    password: asText(input.password),
    address: clientAddress(request),
  });
  return answerWithSession(request, user.id, input, 201);
});
