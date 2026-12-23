import { changeFeed } from "@/server/realtime";
import { userRoute } from "@/server/route";

export const dynamic = "force-dynamic";

const PING_INTERVAL = 15_000;
// Streams are recycled, so a session that was ended elsewhere cannot keep listening.
const MAX_STREAM_AGE = 10 * 60_000;

/** Streams a short signal whenever one of the person's conversations changes. No message text is sent. */
export const GET = userRoute(async ({ request, user }) => {
  const encoder = new TextEncoder();
  let push: (event: string, data?: object) => void = () => {};
  let stop = () => {};

  // Subscribing first means a database problem is answered with a proper error, not a broken stream.
  const unsubscribe = await changeFeed.subscribe(user.id, {
    onChange: (conversationId) => push("change", { conversationId }),
    onLost: () => stop(),
  });

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      push = (event, data = {}) => {
        if (open) controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      const ping = setInterval(() => push("ping"), PING_INTERVAL);
      const expiry = setTimeout(() => stop(), MAX_STREAM_AGE);
      stop = () => {
        if (!open) return;
        open = false;
        clearInterval(ping);
        clearTimeout(expiry);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // The browser went away first, so there is nothing left to close.
        }
      };
      request.signal.addEventListener("abort", () => stop());
      if (request.signal.aborted) stop();
      push("ready");
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // "no-transform" and the nginx hint stop compression and buffering from delaying events.
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
});
