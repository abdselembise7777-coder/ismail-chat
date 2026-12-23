import { deleteMessage, editMessage } from "@/server/messages";
import { asText, json, readJson, userRoute } from "@/server/route";

type Params = { id: string };

export const PATCH = userRoute<Params>(async ({ request, user, params }) => {
  const input = await readJson(request);
  return json(await editMessage(user.id, Number(params.id), asText(input.body)));
});

export const DELETE = userRoute<Params>(async ({ user, params }) =>
  json(await deleteMessage(user.id, Number(params.id))),
);
