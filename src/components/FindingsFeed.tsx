'use client';
import type { Finding } from '../lib/agui-client';
import type { LexComponent } from '../lib/a2ui/types';
import { ClauseCardComponent } from './ClauseCardComponent';
import { ClarificationCard } from './ClarificationCard';
import { ReviewMemoComponent } from './ReviewMemoComponent';

interface Props {
  findings: Finding[];
  onAnswer: (id: string, answer: string) => void;
  pendingClarification: Extract<LexComponent, { type: 'ClarificationRequest' }> | null;
  isRunning: boolean;
  onStartNew?: () => void;
  onAction: (action: string, payload: Record<string, unknown>) => void;
  clauseActions: Record<string, 'accepted' | 'redline' | 'escalated'>;
}

export function FindingsFeed({ findings, onAnswer, pendingClarification, isRunning, onStartNew, onAction, clauseActions }: Props) {
  return (
    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column' }}>
      {findings.length === 0 && !isRunning && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            paddingTop: 80,
            color: 'var(--text-muted)',
            textAlign: 'center',
          }}
        >
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" style={{ marginBottom: 16 }}>
            <rect x="6" y="4" width="28" height="34" rx="3" stroke="var(--border-default)" strokeWidth="2" />
            <path d="M12 12H28M12 18H28M12 24H22" stroke="var(--border-default)" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <p style={{ fontSize: 14, fontWeight: 500, margin: '0 0 6px' }}>No findings yet</p>
          <p style={{ fontSize: 12, margin: 0 }}>Paste a contract and begin review to see clause analysis here.</p>
        </div>
      )}

      {findings.map(finding => {
        if (finding.kind === 'clause') {
          return (
            <ClauseCardComponent
              key={finding.id}
              finding={finding}
              onAction={onAction}
              actionState={clauseActions[finding.component.clauseType]}
            />
          );
        }

        if (finding.kind === 'clarification') {
          const isAnswered = pendingClarification?.id !== finding.component.id;
          return (
            <ClarificationCard
              key={finding.id}
              finding={finding}
              onAnswer={onAnswer}
              isAnswered={isAnswered}
            />
          );
        }

        if (finding.kind === 'memo') {
          return (
            <ReviewMemoComponent
              key={finding.id}
              memo={finding.component}
              onStartNew={onStartNew}
              onAction={onAction}
            />
          );
        }

        if (finding.kind === 'text') {
          return (
            <div
              key={finding.id}
              style={{
                fontSize: 12,
                color: 'var(--text-muted)',
                fontStyle: 'italic',
                lineHeight: 1.55,
                padding: '4px 0 8px',
              }}
            >
              {finding.content}
            </div>
          );
        }

        return null;
      })}

      {isRunning && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 0',
            color: 'var(--text-muted)',
            fontSize: 12,
          }}
        >
          <span className="dot-1" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--text-muted)' }} />
          <span className="dot-2" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--text-muted)' }} />
          <span className="dot-3" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--text-muted)' }} />
          <span style={{ marginLeft: 2 }}>Reviewing…</span>
        </div>
      )}
    </div>
  );
}
