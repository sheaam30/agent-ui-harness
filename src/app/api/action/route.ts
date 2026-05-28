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
import { createOrchestratorAgent } from '../../../lib/agent/agents';
import type { AGUIEvent } from '../../../types/agui';
import type { AgentEvent } from '@earendil-works/pi-agent-core';

function sseFormat(event: AGUIEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

function formatActionMessage(action: string, payload: Record<string, unknown>): string {
  switch (action) {
    case 'clause_accepted':
      return `[UI ACTION: clause_accepted] The reviewer accepted the "${payload.clauseType}" clause (risk: ${payload.risk}). No redline needed. Note this acceptance in the final memo.`;
    case 'clause_redline':
      return `[UI ACTION: clause_redline] The reviewer flagged the "${payload.clauseType}" clause (risk: ${payload.risk}) for redline. This must be revised before signing. Add a specific redline recommendation to the memo.`;
    case 'clause_escalated':
      return `[UI ACTION: clause_escalated] The reviewer escalated the "${payload.clauseType}" clause to partner review. Mark this as an escalation item requiring senior attorney sign-off.`;
    case 'review_approved':
      return `[UI ACTION: review_approved] The reviewer approved the complete review as final. Provide a brief 1-sentence confirmation and any final notes.`;
    case 'bulk_accept_low':
      return `[UI ACTION: bulk_accept_low] The reviewer bulk-accepted all low-risk clauses. None of the low-risk items need redlines. Acknowledge and confirm the count.`;
    default:
      return `[UI ACTION: ${action}] ${JSON.stringify(payload)}`;
  }
}

export async function POST(req: NextRequest) {
  const { sessionId, action, payload } = await req.json() as {
    sessionId: string;
    action: string;
    payload: Record<string, unknown>;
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

        // If pipeline is complete, use (or lazily create) the orchestrator agent
        let agent = session.currentAgent;
        if (session.pipeline.stage === 'complete') {
          if (!session.orchestratorAgent) {
            if (session.pipeline.classification && session.pipeline.memo) {
              session.orchestratorAgent = createOrchestratorAgent(
                session.pipeline.classification,
                session.pipeline.findings,
                session.pipeline.memo
              );
            }
          }
          if (session.orchestratorAgent) {
            agent = session.orchestratorAgent;
          }
        }

        const formattedMessage = formatActionMessage(action, payload);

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

        await agent.prompt(formattedMessage);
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
      'X-Session-Id': sessionId,
    },
  });
}
