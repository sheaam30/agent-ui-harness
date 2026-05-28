import { NextRequest } from 'next/server';
import { getSession } from '../../../lib/session-store';
import { runPipeline } from '../../../lib/pipeline';
import { makeRunStarted, makeRunError } from '../../../lib/agent/event-translator';
import type { AGUIEvent } from '../../../types/agui';

function sseFormat(event: AGUIEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(req: NextRequest) {
  const { sessionId, answer } = await req.json() as { sessionId: string; questionId: string; answer: string };
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AGUIEvent) =>
        controller.enqueue(encoder.encode(sseFormat(event)));

      try {
        const session = getSession(sessionId);
        if (!session) {
          send(makeRunError('Session not found'));
          controller.close();
          return;
        }
        send(makeRunStarted(crypto.randomUUID(), crypto.randomUUID()));
        await runPipeline(session, send, `User answered: ${answer}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        send(makeRunError(msg));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  });
}
