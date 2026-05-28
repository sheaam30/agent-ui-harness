'use client';
import type { LexComponent } from './types';

interface Props {
  component: LexComponent;
  onAnswer?: (questionId: string, answer: string) => void;
}

// Minimal renderer kept for compatibility — primary rendering is done via FindingsFeed components
export function A2UIRenderer({ component, onAnswer: _onAnswer }: Props) {
  switch (component.type) {
    case 'StageUpdate':
      return (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '4px 0' }}>
          Stage: {component.stage} — {component.status}
          {component.message && ` — ${component.message}`}
        </div>
      );
    case 'ClauseCard':
      return (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 0' }}>
          [{component.risk.toUpperCase()}] {component.clauseType}
        </div>
      );
    case 'ClarificationRequest':
      return (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 0' }}>
          Clarification: {component.question}
        </div>
      );
    case 'ReviewMemo':
      return (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 0' }}>
          Review complete: {component.contractType}
        </div>
      );
  }
}
