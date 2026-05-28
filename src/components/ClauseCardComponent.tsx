'use client';
import { useState } from 'react';
import type { Finding } from '../lib/agui-client';

type ClauseFinding = Extract<Finding, { kind: 'clause' }>;

interface Props {
  finding: ClauseFinding;
  onAction: (action: string, payload: Record<string, unknown>) => void;
  actionState?: 'accepted' | 'redline' | 'escalated';
}

const RISK_COLORS = {
  high: {
    border: 'var(--risk-high)',
    bg: 'var(--risk-high-bg)',
    badgeBg: 'var(--risk-high-bg)',
    badgeBorder: 'var(--risk-high-border)',
    badgeText: 'var(--risk-high)',
  },
  medium: {
    border: 'var(--risk-medium)',
    bg: 'var(--risk-medium-bg)',
    badgeBg: 'var(--risk-medium-bg)',
    badgeBorder: 'var(--risk-medium-border)',
    badgeText: 'var(--risk-medium)',
  },
  low: {
    border: 'var(--risk-low)',
    bg: 'var(--risk-low-bg)',
    badgeBg: 'var(--risk-low-bg)',
    badgeBorder: 'var(--risk-low-border)',
    badgeText: 'var(--risk-low)',
  },
};

export function ClauseCardComponent({ finding, onAction, actionState }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { component } = finding;
  const colors = RISK_COLORS[component.risk];

  const clauseTextLong = component.clauseText.length > 160;
  const hasAction = !!actionState;

  const handleAction = (action: string) => {
    if (hasAction) return;
    onAction(action, { clauseType: component.clauseType, risk: component.risk });
  };

  const actionButtons = [
    {
      key: 'clause_accepted',
      state: 'accepted' as const,
      defaultLabel: '✓ Accept',
      activeLabel: '✓ Accepted',
      activeBg: 'var(--risk-low-bg)',
      activeBorder: 'var(--risk-low-border)',
      activeColor: 'var(--risk-low)',
    },
    {
      key: 'clause_redline',
      state: 'redline' as const,
      defaultLabel: '✏ Redline',
      activeLabel: '✏ Redlined',
      activeBg: 'var(--risk-medium-bg)',
      activeBorder: 'var(--risk-medium-border)',
      activeColor: 'var(--risk-medium)',
    },
    {
      key: 'clause_escalated',
      state: 'escalated' as const,
      defaultLabel: '↑ Escalate',
      activeLabel: '↑ Escalated',
      activeBg: 'var(--risk-high-bg)',
      activeBorder: 'var(--risk-high-border)',
      activeColor: 'var(--risk-high)',
    },
  ];

  return (
    <div
      className="animate-slide-up"
      style={{
        background: 'var(--bg-panel)',
        borderRadius: 8,
        border: '1px solid var(--border-subtle)',
        borderLeft: `3px solid ${colors.border}`,
        overflow: 'hidden',
        marginBottom: 12,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px 8px',
        }}
      >
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}
        >
          {component.clauseType}
        </span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            padding: '2px 8px',
            borderRadius: 4,
            background: colors.badgeBg,
            border: `1px solid ${colors.badgeBorder}`,
            color: colors.badgeText,
          }}
        >
          {component.risk}
        </span>
      </div>

      {/* Clause text */}
      <div style={{ padding: '0 16px 10px' }}>
        <p
          style={{
            fontSize: 12,
            fontFamily: 'Georgia, "Times New Roman", serif',
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
            margin: 0,
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitLineClamp: expanded ? undefined : 3,
            WebkitBoxOrient: 'vertical',
            whiteSpace: 'pre-wrap',
          }}
        >
          {component.clauseText}
        </p>
        {clauseTextLong && (
          <button
            onClick={() => setExpanded(prev => !prev)}
            style={{
              background: 'none',
              border: 'none',
              padding: '2px 0',
              fontSize: 11,
              color: 'var(--interactive)',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            {expanded ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>

      {/* Why flagged */}
      <div style={{ padding: '8px 16px', borderTop: '1px solid var(--border-subtle)' }}>
        <p
          style={{
            fontSize: 11,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'var(--text-muted)',
            margin: '0 0 4px',
          }}
        >
          Why flagged
        </p>
        <p
          style={{
            fontSize: 12,
            color: 'var(--text-secondary)',
            lineHeight: 1.5,
            margin: 0,
          }}
        >
          {component.explanation}
        </p>
      </div>

      {/* Recommendation */}
      <div
        style={{
          margin: '8px 16px 12px',
          padding: '10px 12px',
          borderLeft: '3px solid var(--interactive)',
          background: 'rgba(44, 82, 130, 0.05)',
          borderRadius: '0 4px 4px 0',
        }}
      >
        <p
          style={{
            fontSize: 11,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: 'var(--interactive)',
            margin: '0 0 4px',
          }}
        >
          Recommendation
        </p>
        <p
          style={{
            fontSize: 12,
            color: 'var(--text-secondary)',
            lineHeight: 1.5,
            margin: 0,
          }}
        >
          {component.recommendation}
        </p>
      </div>

      {/* Action bar */}
      <div
        style={{
          display: 'flex',
          borderTop: '1px solid var(--border-subtle)',
          pointerEvents: hasAction ? 'none' : 'auto',
        }}
      >
        {actionButtons.map((btn, idx) => {
          const isSelected = actionState === btn.state;
          const isDimmed = hasAction && !isSelected;
          return (
            <button
              key={btn.key}
              onClick={() => handleAction(btn.key)}
              disabled={hasAction}
              style={{
                flex: 1,
                padding: '8px 4px',
                fontSize: 11,
                fontWeight: 600,
                cursor: hasAction ? 'default' : 'pointer',
                border: 'none',
                borderRight: idx < actionButtons.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                borderRadius: 0,
                background: isSelected ? btn.activeBg : 'transparent',
                color: isSelected ? btn.activeColor : 'var(--text-muted)',
                opacity: isDimmed ? 0.4 : 1,
                transition: 'background 0.15s, color 0.15s, opacity 0.15s',
              }}
            >
              {isSelected ? btn.activeLabel : btn.defaultLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
