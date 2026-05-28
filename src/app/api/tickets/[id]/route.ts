import { NextRequest, NextResponse } from 'next/server';
import { getTicket, updateTicket } from '../../../../lib/ticket-store';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ticket = getTicket(id);
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }
  return NextResponse.json({ ticket });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ticket = getTicket(id);
  if (!ticket) {
    return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
  }
  const body = await req.json() as {
    clauseActions?: Record<string, 'accepted' | 'redline' | 'escalated'>;
  };
  if (body.clauseActions) {
    updateTicket(id, { clauseActions: { ...ticket.clauseActions, ...body.clauseActions } });
  }
  return NextResponse.json({ ticket: getTicket(id) });
}
