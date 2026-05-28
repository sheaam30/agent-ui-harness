import { createSession, getSession } from './session-store';
import { createClassifierAgent } from './agent/agents';
import { runPipeline } from './pipeline';
import { createTicket, updateTicket, emitTicketEvent, getTicket } from './ticket-store';
import type { LegalReviewSession } from './session-store';
import type { AGUIEvent } from '../types/agui';

// Factory: creates the send() function that both processTicket and the clarify route use.
// Handles ticket state updates + forwards events to per-ticket SSE subscribers.
export function makeTicketSend(ticketId: string, session: LegalReviewSession): (event: AGUIEvent) => void {
  return (event: AGUIEvent) => {
    // Forward to per-ticket SSE stream
    emitTicketEvent(ticketId, event);

    // Update ticket state from events
    if (event.type === 'CUSTOM_EVENT' && event.name === 'a2ui') {
      const c = event.value;
      if (c.type === 'StageUpdate') {
        const statusMap: Record<string, TicketStatusValue> = {
          classify: 'classifying',
          extract: 'reviewing',
          analyze: 'reviewing',
          synthesize: 'synthesizing',
        };
        if (c.status === 'running') {
          updateTicket(ticketId, {
            status: statusMap[c.stage] ?? 'reviewing',
            currentStage: c.stage,
            currentStageMessage: c.message,
          });
        }
        // After classify completes, capture classification from session
        if (c.stage === 'classify' && c.status === 'complete' && session.pipeline.classification) {
          updateTicket(ticketId, {
            contractType: session.pipeline.classification.contractType,
            parties: session.pipeline.classification.parties,
            agreementType: session.pipeline.classification.agreementType,
          });
        }
      } else if (c.type === 'ClauseCard') {
        const ticket = getTicket(ticketId);
        updateTicket(ticketId, { findingsCount: (ticket?.findingsCount ?? 0) + 1 });
      } else if (c.type === 'ReviewMemo') {
        updateTicket(ticketId, {
          memo: c as import('./agent/tools').CompleteReviewArgs,
          overallRisk: (c as { overallRisk: 'high' | 'medium' | 'low' }).overallRisk,
        });
      }
    }
    if (event.type === 'RUN_FINISHED' && event.outcome.type === 'interrupt') {
      updateTicket(ticketId, { status: 'needs_input' });
    }
  };
}

type TicketStatusValue = 'queued' | 'classifying' | 'reviewing' | 'synthesizing' | 'needs_input' | 'complete' | 'error';

export async function processTicket(ticketId: string, contractText: string): Promise<void> {
  const sessionId = crypto.randomUUID();
  const initialAgent = createClassifierAgent();
  const session = createSession(sessionId, contractText, initialAgent);

  updateTicket(ticketId, {
    status: 'classifying',
    sessionId,
    startedAt: new Date().toISOString(),
  });

  const send = makeTicketSend(ticketId, session);

  try {
    await runPipeline(session, send);
    updateTicket(ticketId, {
      status: 'complete',
      completedAt: new Date().toISOString(),
      findings: session.pipeline.findings,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.toLowerCase().includes('abort')) {
      updateTicket(ticketId, { status: 'error', error: msg });
    }
  } finally {
    // Release the contract text — it was only needed to build agent prompts.
    // Keeping it would hold the full document in memory for the session lifetime.
    session.pipeline.contractText = '';
  }
}

export { getSession };
