import { NextRequest, NextResponse } from 'next/server';
import { getTicket } from '../../../../../lib/ticket-store';
import { getSession } from '../../../../../lib/session-store';
import { runPipeline } from '../../../../../lib/pipeline';
import { makeTicketSend } from '../../../../../lib/queue';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { answer } = await req.json() as { answer: string };

  const ticket = getTicket(id);
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }

  if (!ticket.sessionId) {
    return NextResponse.json({ error: 'No session for this ticket' }, { status: 400 });
  }

  const session = getSession(ticket.sessionId);
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }

  const send = makeTicketSend(id, session);

  // Fire and forget — resume pipeline with user's answer
  runPipeline(session, send, `User answered: ${answer}`).catch(console.error);

  return NextResponse.json({ ok: true });
}
