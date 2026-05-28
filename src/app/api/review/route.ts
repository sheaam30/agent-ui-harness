import { NextRequest } from 'next/server';
import { createSession } from '../../../lib/session-store';
import { createClassifierAgent } from '../../../lib/agent/agents';
import { runPipeline } from '../../../lib/pipeline';
import { makeRunStarted } from '../../../lib/agent/event-translator';
import type { AGUIEvent } from '../../../types/agui';

function sseFormat(event: AGUIEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(req: NextRequest) {
  const { contractText } = await req.json() as { contractText: string };
  const sid = crypto.randomUUID();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AGUIEvent) =>
        controller.enqueue(encoder.encode(sseFormat(event)));

      try {
        const initialAgent = createClassifierAgent();
        const session = createSession(sid, contractText, initialAgent);
        send(makeRunStarted(crypto.randomUUID(), crypto.randomUUID()));
        await runPipeline(session, send);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        controller.enqueue(encoder.encode(sseFormat({ type: 'RUN_ERROR', message: msg })));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'X-Session-Id': sid,
    },
  });
}
