'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { Ticket } from '../lib/ticket-store';
import { NewReviewModal } from './NewReviewModal';
import { QueueEmptyState } from './QueueEmptyState';
import { TicketCard } from './TicketCard';

type FilterTab = 'all' | 'active' | 'complete' | 'needs_input';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'complete', label: 'Complete' },
  { key: 'needs_input', label: 'Needs Input' },
];

const ACTIVE_STATUSES: Ticket['status'][] = ['queued', 'classifying', 'reviewing', 'synthesizing'];

function matchesFilter(ticket: Ticket, filter: FilterTab): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') return ACTIVE_STATUSES.includes(ticket.status);
  if (filter === 'complete') return ticket.status === 'complete';
  if (filter === 'needs_input') return ticket.status === 'needs_input';
  return true;
}

function partiesLabel(ticket: Ticket): string | undefined {
  if (!ticket.parties) return undefined;
  return `${ticket.parties.provider} → ${ticket.parties.client}`;
}

export function QueueDashboard() {
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [showModal, setShowModal] = useState(false);

  // Initial fetch + SSE subscription
  useEffect(() => {
    // Fetch initial list
    fetch('/api/tickets')
      .then(res => res.json())
      .then(({ tickets: list }: { tickets: Ticket[] }) => {
        setTickets(list);
      })
      .catch(console.error);

    // SSE for live updates
    const evtSource = new EventSource('/api/tickets/stream');

    evtSource.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as { type: string; ticket: Ticket };
        if (msg.type === 'ticket_update') {
          setTickets(prev => {
            const idx = prev.findIndex(t => t.id === msg.ticket.id);
            if (idx === -1) {
              // New ticket — add to front
              return [msg.ticket, ...prev];
            }
            const next = [...prev];
            next[idx] = msg.ticket;
            return next;
          });
        }
      } catch {
        // ignore malformed messages
      }
    };

    return () => {
      evtSource.close();
    };
  }, []);

  const handleStart = useCallback(async (file: File) => {
    setShowModal(false);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/tickets', { method: 'POST', body: formData });
      const json = await res.json() as { ticket?: Ticket; error?: string };
      if (!res.ok || !json.ticket) {
        console.error('Failed to create ticket:', json.error);
        return;
      }
      // Ticket appears in list via SSE, but also push optimistically
      setTickets(prev => {
        const exists = prev.some(t => t.id === json.ticket!.id);
        return exists ? prev : [json.ticket!, ...prev];
      });
    } catch (err) {
      console.error('Failed to start review:', err);
    }
  }, []);

  const handleTicketClick = useCallback((ticketId: string) => {
    router.push(`/review/${ticketId}`);
  }, [router]);

  const filtered = tickets.filter(t => matchesFilter(t, activeFilter));

  const tabCount = (filter: FilterTab) =>
    filter === 'all' ? tickets.length : tickets.filter(t => matchesFilter(t, filter)).length;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page)', display: 'flex', flexDirection: 'column' }}>

      {/* Header bar */}
      <header style={{
        height: 48,
        background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
            Lex Bridge
          </span>
          <span style={{
            fontSize: 11, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em',
            color: 'var(--text-muted)',
          }}>
            Contract Review
          </span>
        </div>

        <button
          onClick={() => setShowModal(true)}
          style={{
            padding: '7px 14px', fontSize: 12, fontWeight: 600,
            borderRadius: 6, border: 'none', cursor: 'pointer',
            background: 'var(--text-primary)', color: '#FFFFFF',
            display: 'flex', alignItems: 'center', gap: 5,
            transition: 'opacity 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
        >
          <span style={{ fontSize: 15, lineHeight: 1 }}>+</span>
          New Review
        </button>
      </header>

      {/* Main content */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', maxWidth: 760, width: '100%', margin: '0 auto', padding: '24px 24px 40px' }}>

        {/* Filter tabs */}
        <div style={{
          display: 'flex', gap: 2,
          borderBottom: '1px solid var(--border-subtle)',
          marginBottom: 16,
        }}>
          {FILTER_TABS.map(tab => {
            const isActive = activeFilter === tab.key;
            const count = tabCount(tab.key);
            return (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key)}
                style={{
                  padding: '8px 14px',
                  fontSize: 13, fontWeight: isActive ? 600 : 400,
                  color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  borderBottom: isActive ? '2px solid var(--text-primary)' : '2px solid transparent',
                  marginBottom: -1,
                  display: 'flex', alignItems: 'center', gap: 5,
                  transition: 'color 0.1s',
                }}
              >
                {tab.label}
                {count > 0 && (
                  <span style={{
                    fontSize: 10, fontWeight: 600,
                    padding: '1px 5px', borderRadius: 8,
                    background: isActive ? 'var(--text-primary)' : 'var(--border-default)',
                    color: isActive ? '#FFFFFF' : 'var(--text-muted)',
                    lineHeight: '16px',
                  }}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Ticket list or empty state */}
        {filtered.length === 0 ? (
          <QueueEmptyState onNewReview={() => setShowModal(true)} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map(ticket => (
              <TicketCard
                key={ticket.id}
                filename={ticket.filename}
                status={ticket.status}
                submittedAt={new Date(ticket.submittedAt)}
                parties={partiesLabel(ticket)}
                contractType={ticket.contractType}
                overallRisk={ticket.overallRisk}
                findingsCount={ticket.findingsCount}
                currentStageMessage={ticket.currentStageMessage}
                error={ticket.error}
                onClick={() => handleTicketClick(ticket.id)}
              />
            ))}
          </div>
        )}
      </main>

      {/* New review modal */}
      {showModal && (
        <NewReviewModal
          onClose={() => setShowModal(false)}
          onStart={handleStart}
        />
      )}
    </div>
  );
}
