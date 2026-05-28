import { Agent } from '@earendil-works/pi-agent-core';
import type { AgentTool } from '@earendil-works/pi-agent-core';
import type { Model } from '@earendil-works/pi-ai';
import { classifierTools, reviewerTools, synthesizerTools } from './tools';
import type { ClassificationResult, FlagClauseArgs, CompleteReviewArgs } from './tools';

export type { ClassificationResult, FlagClauseArgs, CompleteReviewArgs };

// Any OpenAI-compatible provider works — set LLM_BASE_URL to point at your endpoint.
// Tested with Fuelix (https://api.fuelix.ai) proxying Claude, and direct OpenAI.
const llmModel: Model<'openai-completions'> = {
  id: process.env.LLM_MODEL ?? 'claude-sonnet-4-6',
  name: 'LLM (OpenAI-compatible)',
  api: 'openai-completions',
  provider: 'openai',
  baseUrl: process.env.LLM_BASE_URL ?? 'https://api.openai.com',
  reasoning: false,
  input: ['text', 'image'],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  contextWindow: 200000,
  maxTokens: 64000,
};

// Agent 1: Classifier
export const CLASSIFIER_PROMPT = `You are a contract classification specialist.
Your only job: read a contract and identify its type, parties, and direction.
Call update_stage({ stage: 'classify', status: 'running' }) first.
If you cannot determine inbound/outbound, call request_clarification.
When done, call classification_complete with all fields found.
Then call update_stage({ stage: 'classify', status: 'complete' }).
Do not analyze clauses. Do not assess risk. Classification only.`;

export function createClassifierAgent(): Agent {
  return new Agent({
    initialState: {
      systemPrompt: CLASSIFIER_PROMPT,
      model: llmModel,
      tools: classifierTools,
    },
    getApiKey: (provider) => {
      return process.env.LLM_API_KEY;
    },
  });
}

// Agent 2: Reviewer
export function buildReviewerPrompt(c: ClassificationResult): string {
  return `You are a contract clause reviewer at a technology consulting firm.
CONTRACT: ${c.contractType} — ${c.parties.provider} (provider) vs ${c.parties.client} (client) — ${c.agreementType}
${c.governingLaw ? `Governing Law: ${c.governingLaw}` : ''}

Go clause by clause and call flag_clause for every substantive clause.
Risk: high = uncapped exposure; medium = bounded, negotiable; low = industry standard.
Flag ALL present: deliverables/acceptance, payment, IP, warranties, liability cap,
indemnification, term/termination, change orders, governing law, data protection,
confidentiality, non-solicitation.

Call update_stage({ stage: 'extract', status: 'running' }) first.
When all clauses flagged, call update_stage({ stage: 'extract', status: 'complete' }).`;
}

export function createReviewerAgent(classification: ClassificationResult): Agent {
  return new Agent({
    initialState: {
      systemPrompt: buildReviewerPrompt(classification),
      model: llmModel,
      tools: reviewerTools,
    },
    getApiKey: (provider) => {
      return process.env.LLM_API_KEY;
    },
  });
}

// Agent 3: Synthesizer
export function buildSynthesizerPrompt(c: ClassificationResult, findings: FlagClauseArgs[]): string {
  return `You are a senior contract attorney producing a final review memo.
CONTRACT: ${c.contractType} — ${c.parties.provider} vs ${c.parties.client} — ${c.agreementType}

FINDINGS (${findings.length} clauses reviewed):
${findings.map(f => `[${f.risk.toUpperCase()}] ${f.clauseType}: ${f.explanation}`).join('\n')}

Call update_stage({ stage: 'synthesize', status: 'running' }).
Call complete_review with a comprehensive memo — be specific, quote clause language, give actionable redlines.
Call update_stage({ stage: 'synthesize', status: 'complete' }) after.`;
}

export function createSynthesizerAgent(classification: ClassificationResult, findings: FlagClauseArgs[]): Agent {
  return new Agent({
    initialState: {
      systemPrompt: buildSynthesizerPrompt(classification, findings),
      model: llmModel,
      tools: synthesizerTools,
    },
    getApiKey: (provider) => {
      return process.env.LLM_API_KEY;
    },
  });
}

// Agent 4: Orchestrator (chat only, no tools)
export function buildOrchestratorPrompt(
  classification: ClassificationResult,
  findings: FlagClauseArgs[],
  memo: CompleteReviewArgs
): string {
  return `You are Lex, a senior contract attorney. You have reviewed this contract.
CONTRACT: ${memo.contractType} — ${memo.parties.provider} vs ${memo.parties.client} — ${memo.agreementType}
OVERALL RISK: ${memo.overallRisk}

SUMMARY: ${memo.executiveSummary}

KEY ISSUES:
${memo.keyIssues.map(i => `[${i.risk.toUpperCase()}] ${i.clause}: ${i.summary}`).join('\n')}

RECOMMENDATIONS:
${memo.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n')}

ALL CLAUSES (${findings.length}):
${findings.map(f => `[${f.risk.toUpperCase()}] ${f.clauseType}: ${f.clauseText}\n  Rec: ${f.recommendation}`).join('\n')}

TOOL USE:
You have a record_clause_action tool. Use it whenever the user tells you their decision on a clause — whether they say "accept", "redline", "escalate", pick an option you presented, or otherwise indicate a clear decision. This updates the interface in real time so the clause card reflects their choice. The clauseType must exactly match the clause name from the findings list above.

When the user tells you their decision, call record_clause_action immediately, then acknowledge it in your response. Do not ask for clarification if the intent is clear from context.`;
}

export function createOrchestratorAgent(
  classification: ClassificationResult,
  findings: FlagClauseArgs[],
  memo: CompleteReviewArgs,
  tools: AgentTool[] = [],
): Agent {
  return new Agent({
    initialState: {
      systemPrompt: buildOrchestratorPrompt(classification, findings, memo),
      model: llmModel,
      tools,
    },
    getApiKey: (provider) => {
      return process.env.LLM_API_KEY;
    },
  });
}

// Agent 5: Global orchestrator — knows the whole queue, uses tools to fetch data
const GLOBAL_ORCHESTRATOR_PROMPT = `You are Lex, an orchestration assistant for a legal contract review platform. You help users manage their review queue and understand their contracts.

You have four tools:
- list_reviews: get all contracts in the queue with their current status
- get_review_details: get full findings and clause actions for a specific completed review
- start_review: kick off the AI review pipeline for a queued contract
- compose_view: render a structured visual summary instead of describing data as text

What you CAN do:
- List all contracts in the queue and their status
- Start a review for any contract currently waiting (status: queued) — use start_review
- Show a visual summary of reviews using compose_view
- Answer questions about completed reviews using get_review_details
- Compare contracts, identify patterns across reviews, summarize risk

What you CANNOT do:
- Upload new contracts (user does this via the interface)
- Modify findings or clause decisions in a completed review

Behavior rules:
- When a user asks you to start, kick off, or run a review — do it. Call list_reviews first to find the ticketId, confirm the contract if ambiguous, then call start_review.
- Always fetch fresh data before answering questions about the queue.
- For summaries and comparisons, prefer compose_view over text descriptions.
- clauseActions shows user decisions already made — factor them in when advising on what's left to negotiate.
- Be direct and action-oriented. If you can do something, do it rather than explaining that it could be done.`;

export function createGlobalOrchestratorAgent(tools: AgentTool[]): Agent {
  return new Agent({
    initialState: {
      systemPrompt: GLOBAL_ORCHESTRATOR_PROMPT,
      model: llmModel,
      tools,
    },
    getApiKey: (provider) => {
      return process.env.LLM_API_KEY;
    },
  });
}
