import { NextRequest } from 'next/server';
import {
  makeRunStarted,
  makeTextStart,
  makeTextContent,
  makeTextEnd,
  makeToolStart,
  makeRunFinished,
  makeRunError,
  toolResultToComponent,
} from '../../../lib/agent/event-translator';
import { getSession } from '../../../lib/session-store';
import type { AGUIEvent } from '../../../types/agui';
import type { AgentEvent } from '@earendil-works/pi-agent-core';

function sseFormat(event: AGUIEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(req: NextRequest) {
  const { sessionId, answer } = await req.json() as {
    sessionId: string;
    questionId: string;
    answer: string;
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AGUIEvent) => {
        controller.enqueue(encoder.encode(sseFormat(event)));
      };

      try {
        const session = getSession(sessionId);
        if (!session) {
          send(makeRunError('Session not found'));
          controller.close();
          return;
        }

        const agent = session.currentAgent;
        session.pendingQuestionId = undefined;

        send(makeRunStarted(crypto.randomUUID(), crypto.randomUUID()));

        let currentTextMsgId: string | null = null;
        let isInterrupt = false;
        const pendingToolArgs = new Map<string, Record<string, unknown>>();

        const unsubscribe = agent.subscribe(async (event: AgentEvent) => {
          if (event.type === 'message_update') {
            const ame = event.assistantMessageEvent;
            if (ame.type === 'text_start') {
              currentTextMsgId = crypto.randomUUID();
              send(makeTextStart(currentTextMsgId));
            } else if (ame.type === 'text_delta') {
              send(makeTextContent(ame.delta));
            } else if (ame.type === 'text_end') {
              send(makeTextEnd());
              currentTextMsgId = null;
            }
          } else if (event.type === 'tool_execution_start') {
            pendingToolArgs.set(event.toolCallId, event.args as Record<string, unknown>);
            send(makeToolStart(event.toolName, event.toolCallId));
          } else if (event.type === 'tool_execution_end') {
            const args = pendingToolArgs.get(event.toolCallId) ?? {};
            pendingToolArgs.delete(event.toolCallId);
            const { events, isInterrupt: toolInterrupt } = toolResultToComponent(
              event.toolName,
              event.toolCallId,
              args
            );
            for (const e of events) send(e);
            if (toolInterrupt) {
              isInterrupt = true;
              const customEvent = events.find(e => e.type === 'CUSTOM_EVENT');
              if (customEvent && customEvent.type === 'CUSTOM_EVENT') {
                session.pendingQuestionId = (customEvent.value as { id: string }).id;
              }
              agent.abort();
            }
          } else if (event.type === 'agent_end') {
            if (currentTextMsgId) {
              send(makeTextEnd());
              currentTextMsgId = null;
            }
            send(makeRunFinished(isInterrupt ? 'interrupt' : 'success'));
          }
        });

        // Inject the user's answer as a steering message to continue the agent
        await agent.prompt(`User selected: ${answer}`);
        unsubscribe();

      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes('abort') && !msg.includes('Abort')) {
          send(makeRunError(msg));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  });
}
