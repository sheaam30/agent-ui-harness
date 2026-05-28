import { Type } from '@sinclair/typebox';
import type { AgentTool } from '@earendil-works/pi-agent-core';
import { getAllTickets, getTicket } from '../ticket-store';
import { processTicket } from '../queue';
import type { ComposeViewPayload } from '../../types/agui';

const list_reviews: AgentTool = {
  name: 'list_reviews',
  label: 'List Reviews',
  description: 'List all contract reviews in the queue with their current status and key metadata.',
  parameters: Type.Object({}),
  execute: async (_toolCallId, _args) => {
    const tickets = getAllTickets();
    const summary = tickets.map(t => ({
      id: t.id,
      filename: t.filename,
      status: t.status,
      submittedAt: t.submittedAt,
      contractType: t.contractType,
      parties: t.parties,
      overallRisk: t.overallRisk,
      findingsCount: t.findingsCount,
      currentStageMessage: t.currentStageMessage,
    }));
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(summary, null, 2) }],
      details: summary,
    };
  },
};

const get_review_details: AgentTool = {
  name: 'get_review_details',
  label: 'Get Review Details',
  description: 'Get the full details of a specific contract review including all findings and the review memo.',
  parameters: Type.Object({
    ticketId: Type.String({ description: 'The ID of the ticket to retrieve' }),
  }),
  execute: async (_toolCallId, args) => {
    const { ticketId } = args as { ticketId: string };
    const ticket = getTicket(ticketId);
    if (!ticket) {
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ error: `Ticket ${ticketId} not found` }) }],
        details: null,
      };
    }
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(ticket, null, 2) }],
      details: ticket,
    };
  },
};

// Lets the agent compose a visual view using registered UI components instead of describing data in text.
// The frontend resolves component names against its registry and renders them natively.
const compose_view: AgentTool = {
  name: 'compose_view',
  label: 'Compose View',
  description: `Render a structured visual view using UI components. Use this instead of describing data in text when showing contract summaries, comparisons, or risk overviews. Available components:
- ContractSummary: { filename, contractType?, parties?: { provider, client }, overallRisk?, findingsCount?, clauseActions? }
Fetch data with list_reviews / get_review_details first, then pass it inline as props.`,
  parameters: Type.Object({
    title: Type.Optional(Type.String({ description: 'Heading shown above the view' })),
    components: Type.Array(
      Type.Object({
        type: Type.String({ description: 'Component name from the registry, e.g. ContractSummary' }),
        props: Type.Record(Type.String(), Type.Unknown(), { description: 'Data props for the component' }),
      }),
      { minItems: 1, description: 'Components to render' }
    ),
  }),
  execute: async (_id, args) => {
    const payload = args as ComposeViewPayload;
    return {
      content: [{ type: 'text' as const, text: `Rendered view: ${payload.title ?? 'untitled'} (${payload.components.length} component${payload.components.length !== 1 ? 's' : ''})` }],
      details: payload,
    };
  },
};

const start_review: AgentTool = {
  name: 'start_review',
  label: 'Start Review',
  description: 'Kick off the AI review pipeline for a contract that is currently in the ready queue (status: queued). Use list_reviews first to find the ticketId.',
  parameters: Type.Object({
    ticketId: Type.String({ description: 'The ID of the queued ticket to start' }),
  }),
  execute: async (_id, args) => {
    const { ticketId } = args as { ticketId: string };
    const ticket = getTicket(ticketId);
    if (!ticket) {
      return { content: [{ type: 'text' as const, text: `Ticket ${ticketId} not found` }], details: null };
    }
    if (ticket.status !== 'queued') {
      return { content: [{ type: 'text' as const, text: `Ticket is already ${ticket.status} — can only start queued tickets` }], details: null };
    }
    if (!ticket.contractText) {
      return { content: [{ type: 'text' as const, text: 'No contract text stored for this ticket' }], details: null };
    }
    processTicket(ticketId, ticket.contractText).catch(console.error);
    return {
      content: [{ type: 'text' as const, text: `Review started for ${ticket.filename}` }],
      details: { ticketId, filename: ticket.filename },
    };
  },
};

export const globalOrchestratorTools: AgentTool[] = [list_reviews, get_review_details, start_review, compose_view];
