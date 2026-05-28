# Agent UI Harness

A proof-of-concept for **bidirectional agent-UI state sharing** using the [AG-UI protocol](https://docs.ag-ui.com). The domain is legal contract review, but the real subject is the interaction model: how an AI agent and a human can work together through a traditional web interface — not just a chat box.

## The core idea

Most agent UIs work like this: user types in chat → agent responds in chat. That's one channel, and it's limiting.

This project proves three different mechanics:

| Mechanic | What it looks like |
|---|---|
| **Agent → whole page** | A live risk badge in the header updates token-by-token as the reviewer agent finds risky clauses — before the final memo is written |
| **Page → agent (implicit)** | Accept/redline clauses using UI buttons. Ask the agent "what's left to negotiate?" — it already knows, without being told in chat |
| **Agent picks components** | Ask the global orchestrator to compare contracts — it renders actual `ContractSummary` cards in the panel, not a text description |

The foundation is **per-page shared state**: each page has a typed state object that both the UI and the agent can read from and write to. Chat is one channel among many, not the primary interface.

## Stack

- **Next.js 16** (Turbopack, App Router)
- **[pi-agent-core](https://www.npmjs.com/package/@earendil-works/pi-agent-core)** — stateful agent with tool execution and event streaming
- **[AG-UI protocol](https://docs.ag-ui.com)** — event layer between agents and UI (fully spec-compliant)
- Any **OpenAI-compatible LLM** — configure via env vars
- **react-markdown + remark-gfm** — formatted agent responses

## Setup

### 1. Environment variables

Copy `.env.local.example` to `.env.local` and fill in your LLM provider:

```bash
cp .env.local.example .env.local
```

```env
LLM_API_KEY=your_api_key_here
LLM_BASE_URL=https://api.openai.com   # or any OpenAI-compatible endpoint
LLM_MODEL=gpt-4o                       # or claude-sonnet-4-6, etc.
```

Works with OpenAI, Azure OpenAI, Anthropic (via proxy), Ollama, and others.

### 2. Install and run

Requires **Node.js >= 22.19.0**.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## How it works

### Upload a contract

Click **New Review**, upload a PDF or DOCX. The app extracts the text and kicks off a three-agent pipeline:

1. **Classifier** — identifies contract type (SOW/MSA/NDA), parties, inbound/outbound direction
2. **Reviewer** — goes clause by clause, calling `flag_clause` for every substantive clause with a risk assessment
3. **Synthesizer** — produces a final review memo with executive summary and ranked recommendations

Each agent uses the AG-UI protocol to stream structured events to the UI as it works.

### Shared state per page

Each page maintains a typed state object that is automatically included as context in every agent message:

```typescript
// Review page state — agent always knows this
interface ReviewSessionState {
  status: 'reviewing' | 'complete' | ...;
  overallRisk?: 'high' | 'medium' | 'low';
  findingsCount: number;
  clauseActions: Record<string, 'accepted' | 'redline' | 'escalated'>;
  // ...
}
```

When you accept a clause using the UI button, that updates `clauseActions` in the state. When you next open the chat, the agent's prompt automatically includes the full state — it already knows what you decided.

When the agent records a decision via chat, it emits a `STATE_DELTA` event that patches the shared state, and the clause card in the UI updates immediately.

### AG-UI events

The app uses the full AG-UI spec:
- `RUN_STARTED` / `RUN_FINISHED` — run lifecycle with `threadId` and `runId`
- `TEXT_MESSAGE_START/CONTENT/END` — streaming text with `role` and `delta`
- `TOOL_CALL_START/END` — tool execution with `toolCallName`
- `STATE_DELTA` — RFC 6902 JSON Patch operations for live state updates
- `STEP_STARTED/STEP_FINISHED` — pipeline stage tracking
- `CUSTOM_EVENT` — declarative component rendering (`compose_view`)

### Chat

Once a review is complete, a **Lex** chat widget lets you ask questions about the contract. Lex knows the full findings, your clause decisions, and the current page state. You can tell it your decision on a clause in chat and the UI updates — no need to go back and click the button.

A **global Ask Lex FAB** on the dashboard talks to an orchestrator agent that can see all contracts in the queue, fetch findings, and compose visual summaries using registered UI components.

## Architecture

```mermaid
flowchart TD
    subgraph Browser["Browser"]
        UI["Dashboard / Review Detail"]
        State["Per-page shared state\n(usePageAgentState)"]
        ChatUI["Chat Widget / FAB"]
    end

    subgraph API["Next.js API Routes"]
        Upload["/api/upload"]
        Tickets["/api/tickets"]
        Events["/api/tickets/[id]/events\nSSE stream"]
        Chat["/api/chat"]
        Orchestrator["/api/orchestrator"]
    end

    subgraph Pipeline["Agent Pipeline"]
        Classifier["Classifier"]
        Reviewer["Reviewer"]
        Synthesizer["Synthesizer"]
        Classifier --> Reviewer --> Synthesizer
    end

    subgraph LLM["LLM Provider"]
        API2["OpenAI-compatible API"]
    end

    UI <--> State
    State -->|"state snapshot\nwith every message"| Chat
    Chat -->|"STATE_DELTA\nupdates UI"| State
    UI --> Upload --> Tickets
    Tickets --> Pipeline
    Pipeline -->|"AG-UI events\nvia SSE"| Events --> UI
    Pipeline --> LLM
    ChatUI --> Chat --> LLM
    ChatUI --> Orchestrator --> LLM
```

## Key files

```
src/
  types/agui.ts              — AG-UI event type definitions (spec-compliant)
  lib/
    use-page-state.ts        — usePageAgentState<T> hook (the core abstraction)
    state-schemas.ts         — ReviewSessionState, DashboardState + serializers
    agent/
      agents.ts              — Agent factory functions
      tools.ts               — AgentTool definitions (TypeBox schemas)
      event-translator.ts    — pi-agent-core events → AG-UI events
      global-tools.ts        — Global orchestrator tools (list_reviews, compose_view)
    pipeline.ts              — Sequential agent orchestration
    ticket-store.ts          — In-memory ticket state + SSE pub/sub
    session-store.ts         — In-memory agent session state
  components/
    Dashboard.tsx            — Main dashboard with shared DashboardState
    ReviewDetailShell.tsx    — Review detail with shared ReviewSessionState
    ChatWidget.tsx           — Per-review chat (injects state snapshot)
    GlobalChatFab.tsx        — Global orchestrator chat + declarative rendering
    MarkdownMessage.tsx      — Markdown renderer for agent responses
```

## Notes

- **All state is in-memory** — restarting the server clears all tickets and sessions
- **Turbopack cache** — disabled (`turbopackFileSystemCacheForDev: false` in `next.config.ts`) to prevent OOM on startup. If you re-enable it and hit memory issues, delete `.next/`
- **Node >= 22.19.0** required by `@earendil-works/pi-agent-core`

## Sample contracts

Sample contracts for testing are in the `samples/` directory (not included in git). Generate them:

```bash
# From the project root
node ../generate-samples.mjs
```

Or upload any PDF or DOCX contract directly.
