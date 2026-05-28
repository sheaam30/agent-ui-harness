'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { Ticket } from '../lib/ticket-store';
import { NewReviewModal } from './NewReviewModal';
import { QueueEmptyState } from './QueueEmptyState';
import { TicketCard } from './TicketCard';
import { MetricsStrip } from './MetricsStrip';
import { ActivityFeed } from './ActivityFeed';
import { GlobalChatFab } from './GlobalChatFab';
import { usePageAgentState } from '../lib/use-page-state';
import { serializeDashboardState } from '../lib/state-schemas';
import type { DashboardState } from '../lib/state-schemas';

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

export function Dashboard() {
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [showModal, setShowModal] = useState(false);

  const initialDashboardState: DashboardState = {
    activeFilter: 'all',
    totalCount: 0,
    activeCount: 0,
    completeCount: 0,
    highRiskCount: 0,
    needsInputCount: 0,
  };

  const { state: dashboardState, patchState, getSnapshot } = usePageAgentState<DashboardState>(initialDashboardState);
  const activeFilter = dashboardState.activeFilter;

  // Keep DashboardState counts in sync with the tickets array
  useEffect(() => {
    const activeStatuses: Ticket['status'][] = ['queued', 'classifying', 'reviewing', 'synthesizing'];
    patchState({
      totalCount: tickets.length,
      activeCount: tickets.filter(t => activeStatuses.includes(t.status)).length,
      completeCount: tickets.filter(t => t.status === 'complete').length,
      highRiskCount: tickets.filter(t => t.overallRisk === 'high').length,
      needsInputCount: tickets.filter(t => t.status === 'needs_input').length,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets]);

  // Initial fetch + SSE subscription
  useEffect(() => {
    fetch('/api/tickets')
      .then(res => res.json())
      .then(({ tickets: list }: { tickets: Ticket[] }) => {
        setTickets(list);
      })
      .catch(console.error);

    const evtSource = new EventSource('/api/tickets/stream');

    evtSource.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as { type: string; ticket: Ticket };
        if (msg.type === 'ticket_update') {
          setTickets(prev => {
            const idx = prev.findIndex(t => t.id === msg.ticket.id);
            if (idx === -1) return [msg.ticket, ...prev];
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
      setTickets(prev => {
        const exists = prev.some(t => t.id === json.ticket!.id);
        return exists ? prev : [json.ticket!, ...prev];
      });
    } catch (err) {
      console.error('Failed to start review:', err);
    }
  }, []);

  const handleStartTicket = useCallback(async (ticketId: string) => {
    try {
      await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId }),
      });
    } catch (err) {
      console.error('Failed to start review:', err);
    }
  }, []);

  const handleStartAll = useCallback(async () => {
    const queued = tickets.filter(t => t.status === 'queued');
    for (const t of queued) {
      await handleStartTicket(t.id);
    }
  }, [tickets, handleStartTicket]);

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
            Agent UI Harness
          </span>
          <span style={{
            fontSize: 11, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em',
            color: 'var(--text-muted)',
          }}>
            Contract Review
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {tickets.some(t => t.status === 'queued') && (
            <button
              onClick={handleStartAll}
              style={{
                padding: '7px 14px', fontSize: 12, fontWeight: 600,
                borderRadius: 6, cursor: 'pointer',
                background: 'var(--interactive)', color: '#FFFFFF', border: 'none',
                display: 'flex', alignItems: 'center', gap: 5,
                transition: 'opacity 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
              onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
            >
              ▶ Start All Ready
            </button>
          )}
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
        </div>
      </header>

      {/* Main scroll area */}
      <main style={{ flex: 1, maxWidth: 1200, width: '100%', margin: '0 auto', padding: '24px 24px 80px' }}>

        {/* Metrics strip */}
        <MetricsStrip tickets={tickets} />

        {/* Two-column layout */}
        <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 20 }}>

          {/* Left column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Quick Actions card */}
            <div style={{
              background: 'var(--bg-panel)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 8,
              padding: '16px 20px',
            }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>
                Quick Actions
              </div>
              <button
                onClick={() => setShowModal(true)}
                style={{
                  width: '100%', padding: '9px 14px', fontSize: 13, fontWeight: 600,
                  borderRadius: 6, border: 'none', cursor: 'pointer',
                  background: 'var(--interactive)', color: '#FFFFFF',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  transition: 'opacity 0.15s', marginBottom: 10,
                }}
                onMouseEnter={e => (e.currentTarget.style.opacity = '0.85')}
                onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
              >
                <span style={{ fontSize: 16, lineHeight: 1 }}>+</span>
                New Review
              </button>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0, lineHeight: 1.5 }}>
                Upload a PDF or DOCX contract for AI-powered clause-by-clause review.
              </p>
            </div>

            {/* Activity Feed */}
            <ActivityFeed />
          </div>

          {/* Right column — Agent Queue */}
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 14 }}>
              Agent Reviews
            </div>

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
                    onClick={() => patchState({ activeFilter: tab.key })}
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
                    onClick={ticket.status !== 'queued' ? () => handleTicketClick(ticket.id) : undefined}
                    onStart={ticket.status === 'queued' ? () => handleStartTicket(ticket.id) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Global Ask Lex FAB */}
      <GlobalChatFab
        getStateSnapshot={getSnapshot}
        serializeState={serializeDashboardState as (state: unknown) => string}
      />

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
