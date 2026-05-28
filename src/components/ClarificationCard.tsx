'use client';
import { useState } from 'react';
import type { Finding } from '../lib/agui-client';

type ClarificationFinding = Extract<Finding, { kind: 'clarification' }>;

interface Props {
  finding: ClarificationFinding;
  onAnswer: (id: string, answer: string) => void;
  isAnswered: boolean;
}

export function ClarificationCard({ finding, onAnswer, isAnswered }: Props) {
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const { component } = finding;

  const handleAnswer = (option: string) => {
    if (isAnswered) return;
    setSelectedAnswer(option);
    onAnswer(component.id, option);
  };

  return (
    <div
      className="animate-slide-up"
      style={{
        background: 'var(--bg-panel)',
        borderRadius: 8,
        border: '1px solid var(--border-subtle)',
        borderLeft: '3px solid var(--interactive)',
        overflow: 'hidden',
        marginBottom: 12,
        opacity: isAnswered ? 0.65 : 1,
        transition: 'opacity 0.2s',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '12px 16px 8px',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="7" stroke="var(--interactive)" strokeWidth="1.5" />
          <path d="M8 7.5V11M8 5V5.5" stroke="var(--interactive)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span
          style={{
            fontSize: 12,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--interactive)',
          }}
        >
          Clarification needed
        </span>
      </div>

      {/* Context */}
      <div style={{ padding: '0 16px 8px' }}>
        <p
          style={{
            fontSize: 11,
            color: 'var(--text-muted)',
            lineHeight: 1.5,
            margin: 0,
          }}
        >
          {component.context}
        </p>
      </div>

      {/* Question */}
      <div style={{ padding: '4px 16px 12px' }}>
        <p
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--text-primary)',
            lineHeight: 1.5,
            margin: 0,
          }}
        >
          {component.question}
        </p>
      </div>

      {/* Options */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          padding: '8px 16px 14px',
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        {component.options.map(option => {
          const isSelected = selectedAnswer === option;
          return (
            <button
              key={option}
              onClick={() => handleAnswer(option)}
              disabled={isAnswered}
              style={{
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: 500,
                borderRadius: 20,
                border: `1.5px solid ${isSelected ? 'var(--interactive)' : 'var(--border-default)'}`,
                background: isSelected ? 'var(--interactive)' : 'var(--bg-card)',
                color: isSelected ? '#FFFFFF' : 'var(--text-secondary)',
                cursor: isAnswered ? 'default' : 'pointer',
                transition: 'all 0.15s',
              }}
            >
              {option}
            </button>
          );
        })}

        {isAnswered && selectedAnswer && (
          <span
            style={{
              fontSize: 11,
              color: 'var(--text-muted)',
              fontStyle: 'italic',
              alignSelf: 'center',
              marginLeft: 4,
            }}
          >
            Selected: {selectedAnswer}
          </span>
        )}
      </div>
    </div>
  );
}
