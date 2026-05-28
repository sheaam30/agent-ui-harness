import type { FlagClauseArgs, CompleteReviewArgs, ClassificationResult } from './agent/tools';
import type { AGUIEvent } from '../types/agui';
import { FIXTURES } from './fixtures';

export type TicketStatus =
  | 'queued'
  | 'classifying'
  | 'reviewing'
  | 'synthesizing'
  | 'needs_input'
  | 'complete'
  | 'error';

export interface Ticket {
  id: string;
  filename: string;
  status: TicketStatus;
  // Stored server-side only — not exposed to clients — so pipeline can start later
  contractText?: string;
  submittedAt: string;
  startedAt?: string;
  completedAt?: string;
  sessionId?: string;
  contractType?: ClassificationResult['contractType'];
  parties?: ClassificationResult['parties'];
  agreementType?: ClassificationResult['agreementType'];
  currentStage?: string;
  currentStageMessage?: string;
  findings: FlagClauseArgs[];
  findingsCount: number;
  clauseActions: Record<string, 'accepted' | 'redline' | 'escalated'>;
  memo?: CompleteReviewArgs;
  overallRisk?: 'high' | 'medium' | 'low';
  error?: string;
}

// Storage
const tickets = new Map<string, Ticket>();

const TICKET_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Prune completed/error tickets older than TICKET_TTL_MS
const pruneInterval = setInterval(() => {
  const now = Date.now();
  for (const [id, ticket] of tickets) {
    const done = ticket.status === 'complete' || ticket.status === 'error';
    const age = now - new Date(ticket.submittedAt).getTime();
    if (done && age > TICKET_TTL_MS) {
      tickets.delete(id);
    }
  }
}, 60 * 60 * 1000); // run every hour
if (pruneInterval.unref) pruneInterval.unref();

export function getTicket(id: string): Ticket | undefined {
  return tickets.get(id);
}

export function getAllTickets(): Ticket[] {
  return Array.from(tickets.values()).sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
}

export function createTicket(id: string, filename: string, contractText?: string): Ticket {
  const ticket: Ticket = {
    id,
    filename,
    status: 'queued',
    submittedAt: new Date().toISOString(),
    findings: [],
    findingsCount: 0,
    clauseActions: {},
    contractText,
  };
  tickets.set(id, ticket);
  emitTicketUpdate(ticket);
  return ticket;
}


export function deleteTicket(id: string): void {
  tickets.delete(id);
}

export function updateTicket(id: string, patch: Partial<Ticket>): Ticket {
  const existing = tickets.get(id);
  if (!existing) throw new Error(`Ticket ${id} not found`);
  const updated: Ticket = { ...existing, ...patch };
  tickets.set(id, updated);
  emitTicketUpdate(updated);
  return updated;
}

// Dashboard SSE — any ticket change
type TicketSub = (ticket: Ticket) => void;
const dashboardSubs = new Set<TicketSub>();

export function subscribeToTicketUpdates(fn: TicketSub): () => void {
  dashboardSubs.add(fn);
  return () => dashboardSubs.delete(fn);
}

export function emitTicketUpdate(ticket: Ticket): void {
  for (const fn of dashboardSubs) {
    try {
      fn(ticket);
    } catch {
      // ignore subscriber errors
    }
  }
}

// Per-ticket AGUIEvent stream — detail view
type EventSub = (event: AGUIEvent) => void;
const ticketEventSubs = new Map<string, Set<EventSub>>();

export function subscribeToTicketEvents(ticketId: string, fn: EventSub): () => void {
  let subs = ticketEventSubs.get(ticketId);
  if (!subs) {
    subs = new Set();
    ticketEventSubs.set(ticketId, subs);
  }
  subs.add(fn);
  return () => {
    const s = ticketEventSubs.get(ticketId);
    if (s) {
      s.delete(fn);
      if (s.size === 0) ticketEventSubs.delete(ticketId);
    }
  };
}

export function emitTicketEvent(ticketId: string, event: AGUIEvent): void {
  const subs = ticketEventSubs.get(ticketId);
  if (!subs) return;
  for (const fn of subs) {
    try {
      fn(event);
    } catch {
      // ignore subscriber errors
    }
  }
}

// Seed the ready queue with sample contracts on server start.
// Runs after all const declarations to avoid temporal dead zone issues.
for (const fixture of FIXTURES) {
  createTicket(crypto.randomUUID(), fixture.filename, fixture.text);
}
