'use client';
import { useState, useEffect, useRef } from 'react';
import type { Ticket } from '../lib/ticket-store';

interface ActivityEvent {
  id: string;
  filename: string;
  message: string;
  risk?: 'high' | 'medium' | 'low';
  timestamp: number;
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function truncateFilename(name: string, max = 28): string {
  if (name.length <= max) return name;
  const ext = name.lastIndexOf('.');
  if (ext > 0) {
    const base = name.slice(0, ext);
    const suffix = name.slice(ext);
    return base.slice(0, max - suffix.length - 1) + '…' + suffix;
  }
  return name.slice(0, max - 1) + '…';
}

const RISK_COLORS: Record<string, string> = {
  high: 'var(--risk-high)',
  medium: 'var(--risk-medium)',
  low: 'var(--risk-low)',
};

function eventFromTicketUpdate(prev: Ticket | undefined, next: Ticket): ActivityEvent | null {
  const now = Date.now();

  // New ticket submitted
  if (!prev && next.status === 'queued') {
    return {
      id: crypto.randomUUID(),
      filename: next.filename,
      message: 'Review started',
      timestamp: now,
    };
  }

  if (!prev) return null;
  if (prev.status === next.status) return null;

  if (next.status === 'complete') {
    return {
      id: crypto.randomUUID(),
      filename: next.filename,
      message: `Review complete — ${next.overallRisk ?? 'unknown'} risk`,
      risk: next.overallRisk,
      timestamp: now,
    };
  }

  if (next.status === 'error') {
    return {
      id: crypto.randomUUID(),
      filename: next.filename,
      message: 'Review failed',
      timestamp: now,
    };
  }

  if (next.status === 'needs_input') {
    return {
      id: crypto.randomUUID(),
      filename: next.filename,
      message: 'Waiting for input',
      timestamp: now,
    };
  }

  return null;
}

const MAX_EVENTS = 15;

export function ActivityFeed() {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const ticketSnapshotRef = useRef<Map<string, Ticket>>(new Map());
  // Update timestamps every 30s for "X ago" display
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const evtSource = new EventSource('/api/tickets/stream');

    evtSource.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as { type: string; ticket: Ticket };
        if (msg.type !== 'ticket_update') return;

        const next = msg.ticket;
        const prev = ticketSnapshotRef.current.get(next.id);
        ticketSnapshotRef.current.set(next.id, next);

        const ev = eventFromTicketUpdate(prev, next);
        if (ev) {
          setEvents(prev => [ev, ...prev].slice(0, MAX_EVENTS));
        }
      } catch {
        // ignore malformed messages
      }
    };

    return () => {
      evtSource.close();
    };
  }, []);

  return (
    <div style={{
      background: 'var(--bg-panel)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 8,
      overflow: 'hidden',
    }}>
      <div style={{
        padding: '12px 16px',
        borderBottom: '1px solid var(--border-subtle)',
        fontSize: 13,
        fontWeight: 600,
        color: 'var(--text-primary)',
      }}>
        Activity
      </div>

      <div style={{ maxHeight: 320, overflowY: 'auto' }}>
        {events.length === 0 ? (
          <div style={{
            padding: '24px 16px',
            textAlign: 'center',
            fontSize: 13,
            color: 'var(--text-muted)',
          }}>
            No recent activity
          </div>
        ) : (
          events.map(ev => (
            <div key={ev.id} style={{
              display: 'flex', alignItems: 'flex-start', gap: 10,
              padding: '10px 16px',
              borderBottom: '1px solid var(--border-subtle)',
            }}>
              {ev.risk ? (
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0, marginTop: 4,
                  background: RISK_COLORS[ev.risk] ?? 'var(--text-muted)',
                }} />
              ) : (
                <div style={{
                  width: 8, height: 8, borderRadius: '50%', flexShrink: 0, marginTop: 4,
                  background: 'var(--text-muted)',
                }} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 1 }}>
                  {truncateFilename(ev.filename)}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                  {ev.message}
                </div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, marginTop: 1 }}>
                {timeAgo(ev.timestamp)}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
