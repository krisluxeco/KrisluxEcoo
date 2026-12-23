export const dynamic = "force-dynamic";

// Sends the server's time every 15 seconds. Browsers tick locally in between
// using the measured offset, so the clock ignores the device's own setting.
const INTERVAL_MS = 15000;

export async function GET(req) {
  const encoder = new TextEncoder();
  let timer;
  const stream = new ReadableStream({
    start(controller) {
      const send = () => controller.enqueue(encoder.encode(`data: ${JSON.stringify({ epochMs: Date.now() })}\n\n`));
      send();
      timer = setInterval(send, INTERVAL_MS);
      req.signal.addEventListener("abort", () => {
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
