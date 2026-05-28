'use client';
import type { PipelineStage } from '../lib/agui-client';

interface Props {
  stages: PipelineStage[];
  findingsCount?: number;
}

function StageCircle({ stage }: { stage: PipelineStage }) {
  if (stage.status === 'complete') {
    return (
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: 'var(--status-complete)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M2.5 7L5.5 10L11.5 4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  }

  if (stage.status === 'error') {
    return (
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: 'var(--status-error)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M3 3L11 11M11 3L3 11" stroke="white" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (stage.status === 'running') {
    return (
      <div
        className="animate-pulse-ring"
        style={{
          width: 28,
          height: 28,
          borderRadius: '50%',
          border: '2.5px solid var(--status-running)',
          background: 'rgba(44, 82, 130, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: 'var(--status-running)',
          }}
        />
      </div>
    );
  }

  // pending
  return (
    <div
      style={{
        width: 28,
        height: 28,
        borderRadius: '50%',
        border: '2px solid var(--border-default)',
        background: 'var(--bg-panel)',
        flexShrink: 0,
      }}
    />
  );
}

export function PipelineStatus({ stages, findingsCount }: Props) {
  const runningStage = stages.find(s => s.status === 'running');

  return (
    <div
      style={{
        background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        gap: 0,
      }}
    >
      {stages.map((stage, i) => (
        <div key={stage.id} style={{ display: 'flex', alignItems: 'center', flex: i < stages.length - 1 ? 1 : undefined }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 80 }}>
            <StageCircle stage={stage} />
            <span
              style={{
                fontSize: 10,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: stage.status === 'pending'
                  ? 'var(--text-muted)'
                  : stage.status === 'running'
                  ? 'var(--status-running)'
                  : stage.status === 'complete'
                  ? 'var(--status-complete)'
                  : 'var(--status-error)',
              }}
            >
              {stage.label}
            </span>
            {stage.status === 'running' && findingsCount !== undefined && findingsCount > 0 && (
              <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {findingsCount} finding{findingsCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {i < stages.length - 1 && (
            <div
              style={{
                flex: 1,
                height: 1,
                background: 'var(--border-default)',
                marginBottom: 20,
                marginLeft: 4,
                marginRight: 4,
              }}
            />
          )}
        </div>
      ))}

      {runningStage?.message && (
        <div
          style={{
            marginLeft: 16,
            fontSize: 12,
            color: 'var(--text-secondary)',
            fontStyle: 'italic',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 280,
          }}
        >
          {runningStage.message}
        </div>
      )}
    </div>
  );
}
