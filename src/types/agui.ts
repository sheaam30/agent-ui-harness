import type { LexComponent } from '../lib/a2ui/types';

// Minimal RFC 6902 JSON Patch operations used for STATE_DELTA
export type JsonPatchOp =
  | { op: 'replace'; path: string; value: unknown }
  | { op: 'add'; path: string; value: unknown }
  | { op: 'remove'; path: string };

// Payload for agent-composed declarative views
export type ComposeViewComponent = {
  type: string;
  props: Record<string, unknown>;
};

export type ComposeViewPayload = {
  title?: string;
  components: ComposeViewComponent[];
};

export type RunOutcome =
  | { type: 'success' }
  | { type: 'interrupt'; interrupts?: unknown[] };

export type AGUIEvent =
  | { type: 'RUN_STARTED'; threadId: string; runId: string }
  | { type: 'TEXT_MESSAGE_START'; messageId: string; role: 'assistant' }
  | { type: 'TEXT_MESSAGE_CONTENT'; delta: string }
  | { type: 'TEXT_MESSAGE_END' }
  | { type: 'TOOL_CALL_START'; toolCallId: string; toolCallName: string }
  | { type: 'TOOL_CALL_END'; toolCallId: string }
  | { type: 'CUSTOM_EVENT'; name: 'a2ui'; value: LexComponent }
  | { type: 'CUSTOM_EVENT'; name: 'compose_view'; value: ComposeViewPayload }
  | { type: 'STATE_DELTA'; delta: JsonPatchOp[] }
  | { type: 'RUN_FINISHED'; outcome: RunOutcome }
  | { type: 'RUN_ERROR'; message: string }
  | { type: 'STEP_STARTED'; stepName: string }
  | { type: 'STEP_FINISHED'; stepName: string }
  | { type: 'TOOL_CALL_RESULT'; messageId: string; toolCallId: string; content: string; role?: 'tool' }
  | { type: 'STATE_SNAPSHOT'; snapshot: unknown };
