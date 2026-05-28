import { NextRequest } from 'next/server';
import { Type } from '@sinclair/typebox';
import { getSession } from '../../../lib/session-store';
import { getTicket, updateTicket } from '../../../lib/ticket-store';
import { createOrchestratorAgent } from '../../../lib/agent/agents';
import {
  makeRunStarted,
  makeTextStart,
  makeTextContent,
  makeTextEnd,
  makeToolStart,
  makeToolEnd,
  makeRunFinished,
  makeRunError,
} from '../../../lib/agent/event-translator';
import type { AGUIEvent } from '../../../types/agui';
import type { AgentEvent, AgentTool } from '@earendil-works/pi-agent-core';

function sseFormat(event: AGUIEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

// Prepends a serialized page state snapshot so the agent knows what the user
// has done in the interface without needing to be told explicitly in chat.
function buildPromptWithState(message: string, stateContext?: string): string {
  if (!stateContext?.trim()) return message;
  return `${stateContext}\n\n${message}`;
}

// Builds the record_clause_action tool with a closure over ticketId so it can
// persist decisions back to the ticket store when the agent records them.
function makeRecordClauseActionTool(ticketId: string | undefined): AgentTool {
  return {
    name: 'record_clause_action',
    label: 'Record Clause Action',
    description: `Record the user's decision on a specific clause and update the interface.
Use this whenever the user explicitly tells you their decision on a clause (accept, redline, or escalate).
The clauseType must exactly match the clause name as it appears in the findings list.`,
    parameters: Type.Object({
      clauseType: Type.String({
        description: 'Exact clause name from the findings, e.g. "IP Assignment — Works Made for Hire"',
      }),
      action: Type.Union(
        [Type.Literal('accepted'), Type.Literal('redline'), Type.Literal('escalated')],
        { description: 'The user\'s decision' }
      ),
    }),
    execute: async (_id, args) => {
      const { clauseType, action } = args as {
        clauseType: string;
        action: 'accepted' | 'redline' | 'escalated';
      };
      // Persist to ticket so future context injections reflect the decision
      if (ticketId) {
        const ticket = getTicket(ticketId);
        if (ticket) {
          updateTicket(ticketId, {
            clauseActions: { ...ticket.clauseActions, [clauseType]: action },
          });
        }
      }
      return {
        content: [{ type: 'text' as const, text: `Recorded: ${clauseType} → ${action}` }],
        details: { clauseType, action },
      };
    },
  };
}

export async function POST(req: NextRequest) {
  const { sessionId, ticketId, stateContext, message } = await req.json() as {
    sessionId: string;
    message: string;
    ticketId?: string;
    stateContext?: string;
  };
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

        // Lazy orchestrator creation — give it the record_clause_action tool
        if (!session.orchestratorAgent) {
          if (!session.pipeline.classification || !session.pipeline.memo) {
            send(makeRunError('Review not complete yet'));
            controller.close();
            return;
          }
          session.orchestratorAgent = createOrchestratorAgent(
            session.pipeline.classification,
            session.pipeline.findings,
            session.pipeline.memo,
            [makeRecordClauseActionTool(ticketId)],
          );
        }

        send(makeRunStarted(crypto.randomUUID(), crypto.randomUUID()));

        const pendingToolArgs = new Map<string, Record<string, unknown>>();

        const unsubscribe = session.orchestratorAgent.subscribe((event: AgentEvent) => {
          if (event.type === 'message_update') {
            const ame = event.assistantMessageEvent;
            if (ame.type === 'text_start') send(makeTextStart(crypto.randomUUID()));
            else if (ame.type === 'text_delta') send(makeTextContent(ame.delta));
            else if (ame.type === 'text_end') send(makeTextEnd());
          } else if (event.type === 'tool_execution_start') {
            pendingToolArgs.set(event.toolCallId, event.args as Record<string, unknown>);
            send(makeToolStart(event.toolName, event.toolCallId));
          } else if (event.type === 'tool_execution_end') {
            send(makeToolEnd(event.toolCallId));
            const args = pendingToolArgs.get(event.toolCallId);
            pendingToolArgs.delete(event.toolCallId);
            // When the agent records a clause action, push a STATE_DELTA so the
            // UI updates the clause card without the user having to click a button.
            if (event.toolName === 'record_clause_action' && args) {
              const { clauseType, action } = args as { clauseType: string; action: string };
              send({
                type: 'STATE_DELTA',
                delta: [{ op: 'add', path: `/clauseActions/${clauseType}`, value: action }],
              });
            }
          }
        });

        const prompt = buildPromptWithState(message, stateContext);
        await session.orchestratorAgent.prompt(prompt);
        unsubscribe();
        send(makeRunFinished('success'));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.toLowerCase().includes('abort')) send(makeRunError(msg));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
  });
}
