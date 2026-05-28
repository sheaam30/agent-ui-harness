import { NextRequest } from 'next/server';
import { subscribeToTicketEvents } from '../../../../../lib/ticket-store';
import { makeRunStarted } from '../../../../../lib/agent/event-translator';
import type { AGUIEvent } from '../../../../../types/agui';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const encode = (s: string) => encoder.encode(s);

      const send = (event: AGUIEvent) => {
        try {
          controller.enqueue(encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // client disconnected
        }
      };

      // Send RUN_STARTED immediately so client knows stream is live
      send(makeRunStarted(crypto.randomUUID(), crypto.randomUUID()));

      // Subscribe to per-ticket events
      const unsubscribe = subscribeToTicketEvents(id, send);

      // Handle client disconnect
      req.signal.addEventListener('abort', () => {
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
