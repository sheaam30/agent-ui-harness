import { NextRequest } from 'next/server';
import { getGlobalOrchestratorAgent } from '../../../lib/global-orchestrator';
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
import type { AGUIEvent, ComposeViewPayload } from '../../../types/agui';
import type { AgentEvent } from '@earendil-works/pi-agent-core';

function sseFormat(event: AGUIEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

function buildPromptWithState(message: string, stateContext?: string): string {
  if (!stateContext?.trim()) return message;
  return `${stateContext}\n\n${message}`;
}

export async function POST(req: NextRequest) {
  const { message, stateContext } = await req.json() as { message: string; stateContext?: string };
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: AGUIEvent) =>
        controller.enqueue(encoder.encode(sseFormat(event)));

      try {
        const agent = getGlobalOrchestratorAgent();

        send(makeRunStarted(crypto.randomUUID(), crypto.randomUUID()));

        // Track pending tool args so we can forward compose_view payload as a CUSTOM_EVENT
        const pendingToolArgs = new Map<string, Record<string, unknown>>();

        const unsubscribe = agent.subscribe((event: AgentEvent) => {
          if (event.type === 'message_update') {
            const ame = event.assistantMessageEvent;
            // Generate a fresh ID per text_start — the agent may produce multiple text
            // segments (before and after tool calls) within a single request.
            if (ame.type === 'text_start') send(makeTextStart(crypto.randomUUID()));
            else if (ame.type === 'text_delta') send(makeTextContent(ame.delta));
            else if (ame.type === 'text_end') send(makeTextEnd());
          } else if (event.type === 'tool_execution_start') {
            pendingToolArgs.set(event.toolCallId, event.args as Record<string, unknown>);
            send(makeToolStart(event.toolName, event.toolCallId));
          } else if (event.type === 'tool_execution_end') {
            const args = pendingToolArgs.get(event.toolCallId);
            pendingToolArgs.delete(event.toolCallId);
            // compose_view: emit a CUSTOM_EVENT so the frontend renders components, not text
            if (event.toolName === 'compose_view' && args) {
              send({ type: 'CUSTOM_EVENT', name: 'compose_view', value: args as ComposeViewPayload });
            }
            send(makeToolEnd(event.toolCallId));
          }
        });

        const prompt = buildPromptWithState(message, stateContext);
        await agent.prompt(prompt);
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
