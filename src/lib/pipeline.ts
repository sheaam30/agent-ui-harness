import type { Agent, AgentEvent } from '@earendil-works/pi-agent-core';
import type { AGUIEvent } from '../types/agui';
import type { LegalReviewSession } from './session-store';
import type { ClassificationResult, FlagClauseArgs } from './agent/tools';
import {
  createClassifierAgent,
  createReviewerAgent,
  createSynthesizerAgent,
} from './agent/agents';
import {
  makeTextStart,
  makeTextContent,
  makeTextEnd,
  makeToolStart,
  makeRunFinished,
  makeRunError,
  makeStateDelta,
  toolResultToComponent,
} from './agent/event-translator';

// Runs a single agent, streams events, captures pipeline data.
// Returns 'complete' or 'interrupted'.
async function runAgentInPipeline(
  agent: Agent,
  prompt: string,
  send: (event: AGUIEvent) => void,
  session: LegalReviewSession
): Promise<'complete' | 'interrupted'> {
  let isInterrupt = false;
  const pendingToolArgs = new Map<string, Record<string, unknown>>();

  const unsubscribe = agent.subscribe(async (event: AgentEvent) => {
    if (event.type === 'message_update') {
      const ame = event.assistantMessageEvent;
      if (ame.type === 'text_start') {
        send(makeTextStart(crypto.randomUUID()));
      } else if (ame.type === 'text_delta') {
        send(makeTextContent(ame.delta));
      } else if (ame.type === 'text_end') {
        send(makeTextEnd());
      }
    } else if (event.type === 'tool_execution_start') {
      pendingToolArgs.set(event.toolCallId, event.args as Record<string, unknown>);
      send(makeToolStart(event.toolName, event.toolCallId));
    } else if (event.type === 'tool_execution_end') {
      const args = pendingToolArgs.get(event.toolCallId) ?? {};
      pendingToolArgs.delete(event.toolCallId);

      // Capture pipeline-state changes
      if (event.toolName === 'classification_complete') {
        session.pipeline.classification = args as ClassificationResult;
      }
      if (event.toolName === 'flag_clause') {
        session.pipeline.findings.push(args as FlagClauseArgs);
        // Emit live risk update so the UI can update outside the feed
        const priority = { high: 3, medium: 2, low: 1 } as const;
        const runningRisk = session.pipeline.findings.reduce<'high' | 'medium' | 'low'>(
          (max, f) => priority[f.risk] > priority[max] ? f.risk : max,
          'low'
        );
        send(makeStateDelta([{ op: 'replace', path: '/overallRisk', value: runningRisk }]));
      }
      if (event.toolName === 'complete_review') {
        session.pipeline.memo = args as import('./agent/tools').CompleteReviewArgs;
      }

      const { events, isInterrupt: toolInterrupt } = toolResultToComponent(
        event.toolName, event.toolCallId, args
      );
      for (const e of events) send(e);

      if (toolInterrupt) {
        isInterrupt = true;
        session.pipeline.interrupted = true;
        const customEvent = events.find(e => e.type === 'CUSTOM_EVENT');
        if (customEvent?.type === 'CUSTOM_EVENT') {
          session.pendingQuestionId = (customEvent.value as { id: string }).id;
        }
        agent.abort();
      }
    }
  });

  try {
    await agent.prompt(prompt);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.toLowerCase().includes('abort')) {
      send(makeRunError(msg));
    }
  } finally {
    unsubscribe();
  }

  return isInterrupt ? 'interrupted' : 'complete';
}

// Entry point for both /api/review (fresh start) and /api/clarify (resume).
// resumePrompt is only provided from /api/clarify.
export async function runPipeline(
  session: LegalReviewSession,
  send: (event: AGUIEvent) => void,
  resumePrompt?: string
): Promise<void> {
  const { pipeline } = session;

  // If interrupted, resume the current agent first
  if (pipeline.interrupted && resumePrompt) {
    pipeline.interrupted = false;
    const outcome = await runAgentInPipeline(
      session.currentAgent,
      resumePrompt,
      send,
      session
    );
    if (outcome === 'interrupted') {
      send(makeRunFinished('interrupt'));
      return;
    }
    // Advance stage after successful resume
    if (pipeline.stage === 'classify') pipeline.stage = 'review';
    else if (pipeline.stage === 'review') pipeline.stage = 'synthesize';
  }

  // Run classify stage
  if (pipeline.stage === 'classify') {
    const classifier = createClassifierAgent();
    session.currentAgent = classifier;
    const outcome = await runAgentInPipeline(
      classifier,
      `Please classify this contract:\n\n${pipeline.contractText}`,
      send,
      session
    );
    if (outcome === 'interrupted') {
      send(makeRunFinished('interrupt'));
      return;
    }
    pipeline.stage = 'review';
  }

  // Run review stage
  if (pipeline.stage === 'review') {
    const reviewer = createReviewerAgent(pipeline.classification!);
    session.currentAgent = reviewer;
    const outcome = await runAgentInPipeline(
      reviewer,
      `Please review this contract clause by clause:\n\n${pipeline.contractText}`,
      send,
      session
    );
    if (outcome === 'interrupted') {
      send(makeRunFinished('interrupt'));
      return;
    }
    pipeline.stage = 'synthesize';
  }

  // Run synthesize stage
  if (pipeline.stage === 'synthesize') {
    const synthesizer = createSynthesizerAgent(pipeline.classification!, pipeline.findings);
    session.currentAgent = synthesizer;
    const outcome = await runAgentInPipeline(
      synthesizer,
      'Please synthesize the findings into a complete review memo.',
      send,
      session
    );
    if (outcome === 'interrupted') {
      send(makeRunFinished('interrupt'));
      return;
    }
    pipeline.stage = 'complete';
  }

  send(makeRunFinished('success'));
}
