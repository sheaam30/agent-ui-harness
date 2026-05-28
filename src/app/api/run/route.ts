import { NextRequest, NextResponse } from 'next/server';
import { getTicket } from '../../../lib/ticket-store';
import { processTicket } from '../../../lib/queue';

export async function POST(req: NextRequest) {
  const { ticketId } = await req.json() as { ticketId: string };

  const ticket = getTicket(ticketId);
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }
  if (ticket.status !== 'queued') {
    return NextResponse.json({ error: 'Ticket is not in queued state' }, { status: 400 });
  }
  if (!ticket.contractText) {
    return NextResponse.json({ error: 'No contract text stored for this ticket' }, { status: 400 });
  }

  // Fire and forget — progress streams via SSE on the ticket events endpoint
  processTicket(ticketId, ticket.contractText).catch(console.error);

  return NextResponse.json({ ok: true });
}
