'use client';

export type TicketStatus =
  | 'queued'
  | 'classifying'
  | 'reviewing'
  | 'synthesizing'
  | 'needs_input'
  | 'complete'
  | 'error';

export type RiskLevel = 'high' | 'medium' | 'low';

export interface TicketCardProps {
  filename: string;
  status: TicketStatus;
  submittedAt: Date;
  parties?: string;
  contractType?: string;
  overallRisk?: RiskLevel;
  findingsCount?: number;
  currentStageMessage?: string;
  error?: string;
  onClick?: () => void;
  onStart?: () => void;
}

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function FileIcon({ filename }: { filename: string }) {
  const isPdf = filename.toLowerCase().endsWith('.pdf');
  return (
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: 6,
        background: isPdf ? '#FDF2F1' : '#EEF3FA',
        border: `1px solid ${isPdf ? 'var(--risk-high-border)' : 'var(--border-default)'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 20,
        flexShrink: 0,
      }}
    >
      {isPdf ? '📄' : '📝'}
    </div>
  );
}

function StatusBadge({ status, overallRisk }: { status: TicketStatus; overallRisk?: RiskLevel }) {
  const running = status === 'classifying' || status === 'reviewing' || status === 'synthesizing';

  if (status === 'queued') {
    return (
      <span style={{
        fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
        padding: '3px 8px', borderRadius: 4,
        background: 'var(--bg-card)', border: '1px solid var(--border-default)',
        color: 'var(--text-muted)',
      }}>
        Queued
      </span>
    );
  }

  if (running) {
    const labels: Record<string, string> = {
      classifying: 'Reading contract',
      reviewing: 'Reviewing clauses',
      synthesizing: 'Writing memo',
    };
    return (
      <span style={{
        fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
        padding: '3px 8px', borderRadius: 4,
        background: 'rgba(44, 82, 130, 0.08)', border: '1px solid rgba(44, 82, 130, 0.2)',
        color: 'var(--status-running)',
        display: 'inline-flex', alignItems: 'center', gap: 5,
      }}>
        <span className="animate-pulse" style={{
          width: 6, height: 6, borderRadius: '50%',
          background: 'var(--status-running)', display: 'inline-block', flexShrink: 0,
        }} />
        {labels[status]}
      </span>
    );
  }

  if (status === 'needs_input') {
    return (
      <span style={{
        fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
        padding: '3px 8px', borderRadius: 4,
        background: 'var(--risk-medium-bg)', border: '1px solid var(--risk-medium-border)',
        color: 'var(--risk-medium)',
        display: 'inline-flex', alignItems: 'center', gap: 5,
      }}>
        <span className="animate-pulse" style={{
          width: 6, height: 6, borderRadius: '50%',
          background: 'var(--risk-medium)', display: 'inline-block', flexShrink: 0,
        }} />
        Needs input
      </span>
    );
  }

  if (status === 'complete') {
    if (!overallRisk) {
      return (
        <span style={{
          fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
          padding: '3px 8px', borderRadius: 4,
          background: 'var(--risk-low-bg)', border: '1px solid var(--risk-low-border)',
          color: 'var(--risk-low)',
        }}>
          Complete
        </span>
      );
    }
    const riskMap = {
      high: { bg: 'var(--risk-high-bg)', border: 'var(--risk-high-border)', color: 'var(--risk-high)', label: 'HIGH RISK' },
      medium: { bg: 'var(--risk-medium-bg)', border: 'var(--risk-medium-border)', color: 'var(--risk-medium)', label: 'MEDIUM RISK' },
      low: { bg: 'var(--risk-low-bg)', border: 'var(--risk-low-border)', color: 'var(--risk-low)', label: 'LOW RISK' },
    };
    const r = riskMap[overallRisk];
    return (
      <span style={{
        fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
        padding: '3px 8px', borderRadius: 4,
        background: r.bg, border: `1px solid ${r.border}`, color: r.color,
      }}>
        {r.label}
      </span>
    );
  }

  if (status === 'error') {
    return (
      <span style={{
        fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em',
        padding: '3px 8px', borderRadius: 4,
        background: 'var(--risk-high-bg)', border: '1px solid var(--risk-high-border)',
        color: 'var(--risk-high)',
      }}>
        Error
      </span>
    );
  }

  return null;
}

function AnimatedDots() {
  return (
    <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center', marginLeft: 4 }}>
      <span className="dot-1" style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--status-running)', display: 'inline-block' }} />
      <span className="dot-2" style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--status-running)', display: 'inline-block' }} />
      <span className="dot-3" style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--status-running)', display: 'inline-block' }} />
    </span>
  );
}

export function TicketCard({
  filename,
  status,
  submittedAt,
  parties,
  overallRisk,
  findingsCount,
  currentStageMessage,
  error,
  onClick,
  onStart,
}: TicketCardProps) {
  const running = status === 'classifying' || status === 'reviewing' || status === 'synthesizing';

  // Truncate filename display
  const displayName = filename.length > 52 ? filename.slice(0, 49) + '…' : filename;

  return (
    <div
      onClick={onClick}
      style={{
        background: 'var(--bg-panel)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 8,
        padding: '16px 20px',
        display: 'flex',
        gap: 14,
        alignItems: 'flex-start',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'box-shadow 0.15s, border-color 0.15s',
      }}
      onMouseEnter={e => {
        if (!onClick) return;
        (e.currentTarget as HTMLDivElement).style.boxShadow = '0 2px 8px rgba(26,25,22,0.08)';
        (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-default)';
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
        (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--border-subtle)';
      }}
    >
      <FileIcon filename={filename} />

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
        {/* Row 1: filename + status badge */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{
            fontSize: 14, fontWeight: 600, color: 'var(--text-primary)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {displayName}
          </span>
          <StatusBadge status={status} overallRisk={overallRisk} />
        </div>

        {/* Row 2: time + parties */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {timeAgo(submittedAt)}
          </span>
          {parties && (
            <>
              <span style={{ fontSize: 12, color: 'var(--border-default)' }}>·</span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {parties}
              </span>
            </>
          )}
        </div>

        {/* Row 3: context strip */}
        {running && (
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 2 }}>
            <span style={{ fontSize: 12, color: 'var(--status-running)' }}>
              {currentStageMessage ?? 'Processing'}
            </span>
            <AnimatedDots />
          </div>
        )}

        {status === 'complete' && findingsCount !== undefined && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
            {overallRisk && (
              <span style={{
                width: 8, height: 8, borderRadius: '50%', display: 'inline-block', flexShrink: 0,
                background: overallRisk === 'high' ? 'var(--risk-high)' : overallRisk === 'medium' ? 'var(--risk-medium)' : 'var(--risk-low)',
              }} />
            )}
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {findingsCount} issue{findingsCount !== 1 ? 's' : ''} found
            </span>
          </div>
        )}

        {status === 'error' && error && (
          <div style={{ fontSize: 12, color: 'var(--risk-high)', marginTop: 2 }}>
            {error}
          </div>
        )}

        {status === 'needs_input' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
            <span style={{ fontSize: 13 }}>⚠</span>
            <span style={{ fontSize: 12, color: 'var(--risk-medium)', fontWeight: 500 }}>
              Waiting for your input
            </span>
          </div>
        )}

        {status === 'queued' && onStart && (
          <div style={{ marginTop: 8 }}>
            <button
              onClick={e => { e.stopPropagation(); onStart(); }}
              style={{
                padding: '5px 14px', fontSize: 12, fontWeight: 600,
                borderRadius: 6, border: 'none', cursor: 'pointer',
                background: 'var(--interactive)', color: '#fff',
                display: 'inline-flex', alignItems: 'center', gap: 5,
                transition: 'opacity 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
            >
              ▶ Start Review
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
