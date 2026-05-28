'use client';
import { useState } from 'react';
import type { LexComponent } from '../lib/a2ui/types';

type ReviewMemo = Extract<LexComponent, { type: 'ReviewMemo' }>;

interface Props {
  memo: ReviewMemo;
  onStartNew?: () => void;
  onAction: (action: string, payload: Record<string, unknown>) => void;
}

const RISK_COLORS = {
  high: { bg: 'var(--risk-high-bg)', border: 'var(--risk-high-border)', text: 'var(--risk-high)', bannerBg: '#C0392B' },
  medium: { bg: 'var(--risk-medium-bg)', border: 'var(--risk-medium-border)', text: 'var(--risk-medium)', bannerBg: '#B7620E' },
  low: { bg: 'var(--risk-low-bg)', border: 'var(--risk-low-border)', text: 'var(--risk-low)', bannerBg: '#1F7A4D' },
};

function buildMarkdown(memo: ReviewMemo): string {
  const lines: string[] = [];
  lines.push(`# Contract Review Memo`);
  lines.push(`**Contract Type:** ${memo.contractType}`);
  lines.push(`**Provider:** ${memo.parties.provider}`);
  lines.push(`**Client:** ${memo.parties.client}`);
  lines.push(`**Agreement Type:** ${memo.agreementType}`);
  lines.push(`**Overall Risk:** ${memo.overallRisk.toUpperCase()}`);
  lines.push('');
  lines.push('## Executive Summary');
  lines.push(memo.executiveSummary);
  lines.push('');
  lines.push('## Key Issues');
  for (const issue of memo.keyIssues) {
    lines.push(`- **${issue.clause}** (${issue.risk.toUpperCase()}): ${issue.summary}`);
  }
  lines.push('');
  lines.push('## Recommendations');
  memo.recommendations.forEach((rec, i) => {
    lines.push(`${i + 1}. ${rec}`);
  });
  return lines.join('\n');
}

export function ReviewMemoComponent({ memo, onStartNew, onAction }: Props) {
  const colors = RISK_COLORS[memo.overallRisk];
  const [approved, setApproved] = useState(false);

  const handleCopyMarkdown = () => {
    const md = buildMarkdown(memo);
    navigator.clipboard.writeText(md).catch(() => {});
  };

  const handleApprove = () => {
    if (approved) return;
    setApproved(true);
    onAction('review_approved', { contractType: memo.contractType, overallRisk: memo.overallRisk });
  };

  return (
    <div
      className="animate-slide-up"
      style={{
        background: 'var(--bg-panel)',
        borderRadius: 10,
        border: '1px solid var(--border-default)',
        overflow: 'hidden',
        marginBottom: 12,
      }}
    >
      {/* Dark header band */}
      <div
        style={{
          background: 'var(--text-primary)',
          padding: '20px 24px 16px',
        }}
      >
        <p
          style={{
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            color: '#8C8A86',
            margin: '0 0 6px',
            fontVariant: 'small-caps',
          }}
        >
          {memo.contractType}
        </p>
        <p
          style={{
            fontSize: 18,
            fontWeight: 600,
            color: '#FFFFFF',
            margin: '0 0 4px',
            lineHeight: 1.3,
          }}
        >
          {memo.parties.provider} / {memo.parties.client}
        </p>
        <p
          style={{
            fontSize: 12,
            color: '#8C8A86',
            margin: 0,
            textTransform: 'capitalize',
          }}
        >
          {memo.agreementType === 'unknown' ? 'Agreement type unclear' : `${memo.agreementType} agreement`}
        </p>
      </div>

      {/* Risk banner */}
      <div
        style={{
          background: colors.bannerBg,
          padding: '8px 24px',
          textAlign: 'center',
        }}
      >
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: '#FFFFFF',
          }}
        >
          Overall Risk: {memo.overallRisk.toUpperCase()}
        </span>
      </div>

      {/* Body */}
      <div style={{ padding: '20px 24px' }}>

        {/* Executive Summary */}
        <section style={{ marginBottom: 24 }}>
          <h3
            style={{
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--text-muted)',
              margin: '0 0 8px',
            }}
          >
            Executive Summary
          </h3>
          <p
            style={{
              fontSize: 13,
              lineHeight: 1.65,
              color: 'var(--text-secondary)',
              margin: 0,
            }}
          >
            {memo.executiveSummary}
          </p>
        </section>

        {/* Key Issues */}
        {memo.keyIssues.length > 0 && (
          <section style={{ marginBottom: 24 }}>
            <h3
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--text-muted)',
                margin: '0 0 10px',
              }}
            >
              Key Issues
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {memo.keyIssues.map((issue, i) => {
                const ic = RISK_COLORS[issue.risk];
                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 6,
                      background: ic.bg,
                      border: `1px solid ${ic.border}`,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: ic.text,
                        padding: '2px 6px',
                        border: `1px solid ${ic.border}`,
                        borderRadius: 3,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        marginTop: 1,
                      }}
                    >
                      {issue.risk}
                    </span>
                    <div>
                      <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {issue.clause}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {' '}— {issue.summary}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recommendations */}
        {memo.recommendations.length > 0 && (
          <section style={{ marginBottom: 20 }}>
            <h3
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--text-muted)',
                margin: '0 0 10px',
              }}
            >
              Recommendations
            </h3>
            <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {memo.recommendations.map((rec, i) => (
                <li
                  key={i}
                  style={{
                    fontSize: 13,
                    lineHeight: 1.55,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {rec}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10, paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
          <button
            onClick={handleCopyMarkdown}
            style={{
              padding: '8px 16px',
              fontSize: 12,
              fontWeight: 600,
              borderRadius: 5,
              border: '1px solid var(--border-default)',
              background: 'var(--bg-card)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            Copy as Markdown
          </button>
          <button
            onClick={handleApprove}
            disabled={approved}
            style={{
              padding: '8px 16px',
              fontSize: 12,
              fontWeight: 600,
              borderRadius: 5,
              border: approved ? 'none' : '1px solid var(--risk-low-border)',
              background: approved ? 'var(--risk-low)' : 'var(--risk-low-bg)',
              color: approved ? '#FFFFFF' : 'var(--risk-low)',
              cursor: approved ? 'default' : 'pointer',
              transition: 'background 0.15s, color 0.15s',
            }}
          >
            {approved ? '✓ Review Approved' : '✓ Approve Review'}
          </button>
          {onStartNew && (
            <button
              onClick={onStartNew}
              style={{
                padding: '8px 16px',
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 5,
                border: 'none',
                background: 'var(--text-primary)',
                color: '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              Start New Review
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
