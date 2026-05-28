import { NextRequest } from 'next/server';
import { getAllTickets, subscribeToTicketUpdates } from '../../../../lib/ticket-store';
import type { Ticket } from '../../../../lib/ticket-store';

export async function GET(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const encode = (s: string) => encoder.encode(s);

      const send = (ticket: Ticket) => {
        try {
          controller.enqueue(encode(`data: ${JSON.stringify({ type: 'ticket_update', ticket })}\n\n`));
        } catch {
          // client disconnected
        }
      };

      // Send all current tickets immediately on connect
      for (const ticket of getAllTickets()) {
        send(ticket);
      }

      // Subscribe to future updates
      const unsubscribe = subscribeToTicketUpdates(send);

      // Keepalive every 15s
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encode(': keepalive\n\n'));
        } catch {
          clearInterval(heartbeat);
        }
      }, 15000);

      // Handle client disconnect
      req.signal.addEventListener('abort', () => {
        unsubscribe();
        clearInterval(heartbeat);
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
