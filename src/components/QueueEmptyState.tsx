'use client';

interface Props {
  onNewReview: () => void;
}

export function QueueEmptyState({ onNewReview }: Props) {
  return (
    <div style={{
      flex: 1,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 16, padding: '60px 24px',
    }}>
      {/* Illustration */}
      <div style={{
        width: 80, height: 80,
        borderRadius: 16,
        background: 'var(--bg-panel)',
        border: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 36,
        boxShadow: '0 1px 4px rgba(26,25,22,0.06)',
      }}>
        📂
      </div>

      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
          No contracts in queue
        </p>
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
          Upload a contract to get started
        </p>
      </div>

      <button
        onClick={onNewReview}
        style={{
          marginTop: 4,
          padding: '9px 20px', fontSize: 13, fontWeight: 600,
          borderRadius: 6, border: 'none', cursor: 'pointer',
          background: 'var(--text-primary)', color: '#FFFFFF',
          display: 'flex', alignItems: 'center', gap: 6,
          transition: 'opacity 0.15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
        onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
      >
        <span style={{ fontSize: 15 }}>+</span>
        New Review
      </button>
    </div>
  );
}
