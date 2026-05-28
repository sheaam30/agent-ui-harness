import type { Agent } from '@earendil-works/pi-agent-core';
import type { ClassificationResult, FlagClauseArgs, CompleteReviewArgs } from './agent/tools';

export type PipelineStage = 'classify' | 'review' | 'synthesize' | 'complete';

export interface PipelineState {
  stage: PipelineStage;
  contractText: string;
  classification?: ClassificationResult;
  findings: FlagClauseArgs[];
  memo?: CompleteReviewArgs;
  interrupted: boolean;
}

export interface LegalReviewSession {
  currentAgent: Agent;
  pipeline: PipelineState;
  orchestratorAgent?: Agent;
  pendingQuestionId?: string;
  createdAt: number;
  lastAccessedAt: number;
}

const sessions = new Map<string, LegalReviewSession>();

const SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

// Prune sessions that haven't been accessed in SESSION_TTL_MS
const pruneInterval = setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.lastAccessedAt > SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}, 30 * 60 * 1000); // run every 30 minutes
// Don't block process exit on this interval
if (pruneInterval.unref) pruneInterval.unref();

export function getSession(id: string): LegalReviewSession | undefined {
  const session = sessions.get(id);
  if (session) session.lastAccessedAt = Date.now();
  return session;
}

export function deleteSession(id: string): void {
  sessions.delete(id);
}

export function createSession(id: string, contractText: string, initialAgent: Agent): LegalReviewSession {
  const now = Date.now();
  const session: LegalReviewSession = {
    currentAgent: initialAgent,
    pipeline: {
      stage: 'classify',
      contractText,
      findings: [],
      interrupted: false,
    },
    createdAt: now,
    lastAccessedAt: now,
  };
  sessions.set(id, session);
  return session;
}
