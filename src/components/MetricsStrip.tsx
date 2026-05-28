import type { Ticket } from '../lib/ticket-store';

interface Props {
  tickets: Ticket[];
}

const ACTIVE_STATUSES: Ticket['status'][] = ['queued', 'classifying', 'reviewing', 'synthesizing'];

function StatCard({ value, label }: { value: number; label: string }) {
  return (
    <div style={{
      flex: 1,
      padding: '16px 20px',
      borderRadius: 8,
      background: 'var(--bg-panel)',
      border: '1px solid var(--border-subtle)',
    }}>
      <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, fontWeight: 500 }}>
        {label}
      </div>
    </div>
  );
}

export function MetricsStrip({ tickets }: Props) {
  const total = tickets.length;
  const inProgress = tickets.filter(t => ACTIVE_STATUSES.includes(t.status)).length;
  const complete = tickets.filter(t => t.status === 'complete').length;
  const highRisk = tickets.filter(t => t.status === 'complete' && t.overallRisk === 'high').length;

  return (
    <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
      <StatCard value={total} label="Total Reviews" />
      <StatCard value={inProgress} label="In Progress" />
      <StatCard value={complete} label="Complete" />
      <StatCard value={highRisk} label="High Risk" />
    </div>
  );
}
