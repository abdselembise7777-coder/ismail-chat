import { deleteConversation, getConversation } from "@/server/conversations";
import { json, userRoute } from "@/server/route";

type Params = { id: string };

export const GET = userRoute<Params>(async ({ user, params }) =>
  json(await getConversation(user.id, params.id)),
);

export const DELETE = userRoute<Params>(async ({ user, params }) => {
  await deleteConversation(user.id, params.id);
  return json({ ok: true });
});
