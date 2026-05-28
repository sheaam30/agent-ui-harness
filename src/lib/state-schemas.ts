export interface ReviewSessionState {
  ticketId: string;
  filename: string;
  status: 'queued' | 'classifying' | 'reviewing' | 'synthesizing' | 'needs_input' | 'complete' | 'error';
  currentStage?: string;
  contractType?: string;
  parties?: { provider: string; client: string };
  agreementType?: 'inbound' | 'outbound' | 'unknown';
  overallRisk?: 'high' | 'medium' | 'low';
  findingsCount: number;
  highRiskCount: number;
  mediumRiskCount: number;
  clauseActions: Record<string, 'accepted' | 'redline' | 'escalated'>;
  pendingQuestion?: { question: string; options: string[] };
}

export interface DashboardState {
  activeFilter: 'all' | 'active' | 'complete' | 'needs_input';
  totalCount: number;
  activeCount: number;
  completeCount: number;
  highRiskCount: number;
  needsInputCount: number;
}

const ACTION_LABELS: Record<string, string> = {
  accepted: 'accepted as-is',
  redline: 'flagged for redline',
  escalated: 'escalated for legal review',
};

export function serializeReviewState(state: ReviewSessionState): string {
  const lines: string[] = [];

  const title = state.filename
    ? `[Page: Contract Review — ${state.filename}]`
    : '[Page: Contract Review]';
  lines.push(title);

  // Contract identity line
  const parts: string[] = [];
  if (state.contractType) parts.push(state.contractType);
  if (state.agreementType && state.agreementType !== 'unknown') parts.push(`(${state.agreementType})`);
  if (state.parties) parts.push(`${state.parties.provider} → ${state.parties.client}`);
  if (parts.length > 0) lines.push(`Contract: ${parts.join(' ')}`);

  lines.push(`Status: ${state.status}`);

  // Risk summary
  if (state.overallRisk) {
    lines.push(`Risk so far: ${state.overallRisk.toUpperCase()} (${state.highRiskCount} high, ${state.mediumRiskCount} medium)`);
  }
  if (state.findingsCount > 0) {
    lines.push(`Findings: ${state.findingsCount} clauses reviewed`);
  }

  // Clause actions
  const entries = Object.entries(state.clauseActions);
  const totalClauses = state.findingsCount;
  const actionedCount = entries.length;
  const unanswered = totalClauses - actionedCount;

  if (entries.length > 0) {
    lines.push('User decisions:');
    for (const [clause, action] of entries) {
      lines.push(`  • ${clause} → ${ACTION_LABELS[action] ?? action}`);
    }
    if (unanswered > 0) {
      lines.push(`  (${unanswered} clause${unanswered === 1 ? '' : 's'} not yet actioned)`);
    }
  }

  // Pending question
  if (state.pendingQuestion) {
    lines.push(`Pending question: ${state.pendingQuestion.question}`);
    if (state.pendingQuestion.options.length > 0) {
      lines.push(`Options: ${state.pendingQuestion.options.join(', ')}`);
    }
  }

  return lines.join('\n');
}

export function serializeDashboardState(state: DashboardState): string {
  const lines: string[] = [];
  lines.push('[Page: Dashboard]');
  lines.push(`Queue: ${state.totalCount} total — ${state.activeCount} active, ${state.completeCount} complete`);
  lines.push(`Filter: ${state.activeFilter}`);
  lines.push(`High-risk reviews: ${state.highRiskCount}`);
  lines.push(`Needs input: ${state.needsInputCount}`);
  return lines.join('\n');
}
