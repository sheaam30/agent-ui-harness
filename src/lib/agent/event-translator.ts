import type { AGUIEvent, JsonPatchOp, RunOutcome } from '../../types/agui';
import type { LexComponent } from '../a2ui/types';

export function makeRunStarted(threadId: string, runId: string): AGUIEvent {
  return { type: 'RUN_STARTED', threadId, runId };
}

export function makeTextStart(messageId: string): AGUIEvent {
  return { type: 'TEXT_MESSAGE_START', messageId, role: 'assistant' };
}

export function makeTextContent(delta: string): AGUIEvent {
  return { type: 'TEXT_MESSAGE_CONTENT', delta };
}

export function makeTextEnd(): AGUIEvent {
  return { type: 'TEXT_MESSAGE_END' };
}

export function makeToolStart(toolName: string, toolCallId: string): AGUIEvent {
  return { type: 'TOOL_CALL_START', toolCallId, toolCallName: toolName };
}

export function makeToolEnd(toolCallId: string): AGUIEvent {
  return { type: 'TOOL_CALL_END', toolCallId };
}

export function makeA2UIEvent(component: LexComponent): AGUIEvent {
  return { type: 'CUSTOM_EVENT', name: 'a2ui', value: component };
}

export function makeRunFinished(outcome: 'success' | 'interrupt'): AGUIEvent {
  const outcomeObj: RunOutcome = outcome === 'success' ? { type: 'success' } : { type: 'interrupt' };
  return { type: 'RUN_FINISHED', outcome: outcomeObj };
}

export function makeRunError(message: string): AGUIEvent {
  return { type: 'RUN_ERROR', message };
}

export function makeStateDelta(delta: JsonPatchOp[]): AGUIEvent {
  return { type: 'STATE_DELTA', delta };
}

export function toolResultToComponent(
  toolName: string,
  toolCallId: string,
  input: Record<string, unknown>
): { events: AGUIEvent[]; isInterrupt: boolean } {
  const events: AGUIEvent[] = [makeToolEnd(toolCallId)];
  let isInterrupt = false;

  if (toolName === 'update_stage') {
    const stage = input.stage as string;
    const status = input.status as 'running' | 'complete' | 'error';
    events.push(makeA2UIEvent({
      type: 'StageUpdate',
      stage: stage as 'classify' | 'extract' | 'analyze' | 'synthesize',
      status,
      message: input.message as string | undefined,
    }));
    if (status === 'running') {
      events.push({ type: 'STEP_STARTED', stepName: stage });
    } else if (status === 'complete') {
      events.push({ type: 'STEP_FINISHED', stepName: stage });
    }
  } else if (toolName === 'flag_clause') {
    events.push(makeA2UIEvent({
      type: 'ClauseCard',
      clauseType: input.clauseType as string,
      clauseText: input.clauseText as string,
      risk: input.risk as 'high' | 'medium' | 'low',
      explanation: input.explanation as string,
      recommendation: input.recommendation as string,
    }));
  } else if (toolName === 'request_clarification') {
    const id = crypto.randomUUID();
    events.push(makeA2UIEvent({
      type: 'ClarificationRequest',
      id,
      question: input.question as string,
      context: input.context as string,
      options: input.options as string[],
    }));
    isInterrupt = true;
  } else if (toolName === 'complete_review') {
    events.push(makeA2UIEvent({
      type: 'ReviewMemo',
      contractType: input.contractType as string,
      parties: input.parties as { provider: string; client: string },
      agreementType: input.agreementType as 'inbound' | 'outbound' | 'unknown',
      overallRisk: input.overallRisk as 'high' | 'medium' | 'low',
      executiveSummary: input.executiveSummary as string,
      keyIssues: input.keyIssues as Array<{ clause: string; risk: 'high' | 'medium' | 'low'; summary: string }>,
      recommendations: input.recommendations as string[],
    }));
  }

  return { events, isInterrupt };
}
