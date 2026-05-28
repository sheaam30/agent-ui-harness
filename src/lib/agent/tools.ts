import { Type } from '@sinclair/typebox';
import type { AgentTool } from '@earendil-works/pi-agent-core';

type UpdateStageArgs = {
  stage: 'classify' | 'extract' | 'analyze' | 'synthesize';
  status: 'running' | 'complete';
  message?: string;
};

export type FlagClauseArgs = {
  clauseType: string;
  clauseText: string;
  risk: 'high' | 'medium' | 'low';
  explanation: string;
  recommendation: string;
};

type RequestClarificationArgs = {
  question: string;
  context: string;
  options: string[];
};

export type CompleteReviewArgs = {
  contractType: string;
  parties: { provider: string; client: string };
  agreementType: 'inbound' | 'outbound' | 'unknown';
  overallRisk: 'high' | 'medium' | 'low';
  executiveSummary: string;
  keyIssues: Array<{ clause: string; risk: 'high' | 'medium' | 'low'; summary: string }>;
  recommendations: string[];
};

export type ClassificationResult = {
  contractType: 'SOW' | 'MSA' | 'NDA' | 'Other';
  parties: { provider: string; client: string };
  agreementType: 'inbound' | 'outbound' | 'unknown';
  effectiveDate?: string;
  governingLaw?: string;
  notes?: string;
};

const update_stage: AgentTool = {
  name: 'update_stage',
  label: 'Update Stage',
  description: 'Signal which review stage you are currently in. Call at the start of each stage.',
  parameters: Type.Object({
    stage: Type.Union(
      [
        Type.Literal('classify'),
        Type.Literal('extract'),
        Type.Literal('analyze'),
        Type.Literal('synthesize'),
      ],
      { description: 'The current review stage' }
    ),
    status: Type.Union(
      [Type.Literal('running'), Type.Literal('complete')],
      { description: 'Whether the stage is starting or finishing' }
    ),
    message: Type.Optional(
      Type.String({ description: 'Human-readable status message, e.g. "Identified SOW between Acme Corp and Contoso Inc."' })
    ),
  }),
  execute: async (_toolCallId, args) => {
    const a = args as UpdateStageArgs;
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ type: 'ui_stage', stage: a.stage, status: a.status, message: a.message }) }],
      details: a,
    };
  },
};

const flag_clause: AgentTool = {
  name: 'flag_clause',
  label: 'Flag Clause',
  description: 'Flag a specific contract clause with its risk assessment. Call once per clause you identify as noteworthy.',
  parameters: Type.Object({
    clauseType: Type.String({ description: 'The type of clause, e.g. "Indemnification", "Liability Cap", "IP Assignment"' }),
    clauseText: Type.String({ description: 'The exact or paraphrased clause text, max 300 chars' }),
    risk: Type.Union(
      [Type.Literal('high'), Type.Literal('medium'), Type.Literal('low')],
      { description: 'Risk level: high = uncapped exposure; medium = suboptimal but bounded; low = industry standard' }
    ),
    explanation: Type.String({ description: 'Why this clause is flagged, 1-2 sentences' }),
    recommendation: Type.String({ description: 'What to do about it, 1-2 sentences' }),
  }),
  execute: async (_toolCallId, args) => {
    const a = args as FlagClauseArgs;
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ type: 'ui_clause', ...a }) }],
      details: a,
    };
  },
};

const request_clarification: AgentTool = {
  name: 'request_clarification',
  label: 'Request Clarification',
  description: 'Ask the user a clarifying question when you need more context to complete the review. Use sparingly — only for questions that materially affect the analysis.',
  parameters: Type.Object({
    question: Type.String({ description: 'The question to ask the user' }),
    context: Type.String({ description: 'Brief explanation of why you need this information' }),
    options: Type.Array(Type.String(), { description: '2-4 predefined answer options' }),
  }),
  execute: async (_toolCallId, args) => {
    const a = args as RequestClarificationArgs;
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ type: 'ui_clarification', ...a }) }],
      details: a,
    };
  },
};

const complete_review: AgentTool = {
  name: 'complete_review',
  label: 'Complete Review',
  description: 'Call this when you have finished reviewing all clauses. Provide a complete review memo.',
  parameters: Type.Object({
    contractType: Type.String({ description: 'Contract type, e.g. "Statement of Work", "Master Service Agreement", "NDA"' }),
    parties: Type.Object({
      provider: Type.String({ description: 'The service provider party' }),
      client: Type.String({ description: 'The client party' }),
    }),
    agreementType: Type.Union(
      [Type.Literal('inbound'), Type.Literal('outbound'), Type.Literal('unknown')],
      { description: 'inbound = firm receives services; outbound = firm provides services' }
    ),
    overallRisk: Type.Union(
      [Type.Literal('high'), Type.Literal('medium'), Type.Literal('low')],
      { description: 'Overall contract risk level' }
    ),
    executiveSummary: Type.String({ description: '2-3 sentence executive summary of the contract' }),
    keyIssues: Type.Array(
      Type.Object({
        clause: Type.String({ description: 'Clause name' }),
        risk: Type.Union([Type.Literal('high'), Type.Literal('medium'), Type.Literal('low')]),
        summary: Type.String({ description: 'One-sentence summary of the issue' }),
      }),
      { description: 'Key issues identified during review' }
    ),
    recommendations: Type.Array(
      Type.String(),
      { description: '3-5 actionable recommendations' }
    ),
  }),
  execute: async (_toolCallId, args) => {
    const a = args as CompleteReviewArgs;
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ type: 'ui_memo', ...a }) }],
      details: a,
    };
  },
};

const classification_complete: AgentTool = {
  name: 'classification_complete',
  label: 'Classification Complete',
  description: 'Signal that contract classification is complete. Call this after identifying the contract type, parties, and direction.',
  parameters: Type.Object({
    contractType: Type.Union([
      Type.Literal('SOW'), Type.Literal('MSA'), Type.Literal('NDA'), Type.Literal('Other'),
    ], { description: 'Contract type' }),
    parties: Type.Object({
      provider: Type.String({ description: 'The party providing services' }),
      client: Type.String({ description: 'The client party receiving services' }),
    }),
    agreementType: Type.Union([
      Type.Literal('inbound'), Type.Literal('outbound'), Type.Literal('unknown'),
    ], { description: 'inbound = firm receives services; outbound = firm provides services' }),
    effectiveDate: Type.Optional(Type.String({ description: 'Contract effective date if found' })),
    governingLaw: Type.Optional(Type.String({ description: 'Governing law jurisdiction if identifiable' })),
    notes: Type.Optional(Type.String({ description: 'Anything unusual about this contract' })),
  }),
  execute: async (_toolCallId, args) => {
    const a = args as ClassificationResult;
    return {
      content: [{ type: 'text' as const, text: JSON.stringify({ type: 'classification_complete', ...a }) }],
      details: a,
    };
  },
};

// Named tool arrays for each agent role
export const classifierTools: AgentTool[] = [update_stage, request_clarification, classification_complete];
export const reviewerTools: AgentTool[] = [update_stage, flag_clause, request_clarification];
export const synthesizerTools: AgentTool[] = [update_stage, complete_review];

// Combined array — backwards compat
export const lexTools: AgentTool[] = [update_stage, flag_clause, request_clarification, complete_review];
