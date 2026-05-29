# Agent UI Harness

A proof-of-concept for **bidirectional agent-UI state sharing** using the [AG-UI protocol](https://docs.ag-ui.com). The domain is legal contract review, but the real subject is the interaction model: how an AI agent and a human can work together through a traditional web interface — not just a chat box.

## The core idea

Most agent UIs work like this: user types in chat → agent responds in chat. That's one channel, and it's limiting.

This project demonstrates four distinct generative UI patterns, each with a different relationship between agent and interface:

| Pattern | Where it lives | How it works |
|---|---|---|
| **Static agent-populated** | Right panel — findings feed | Fixed layout; agent streams clause cards and memo into it |
| **AG-UI state sync** | Header risk badge | Agent emits `STATE_DELTA` patches; any subscribed component re-renders |
| **A2UI dynamic workspace** | Left panel | Agent decides what component to show based on pipeline stage; replaces the whole panel |
| **Declarative component selection** | Global chat FAB | Agent picks from a registered component vocabulary; frontend renders natively |

Chat is one channel among many, not the primary interface. The foundation is **per-page shared state** that both the agent and the UI can read from and write to.

---

## The four generative UI patterns

### 1. Static agent-populated UI

The simplest form. The layout is fixed at build time; the agent populates it with data via structured events.

**Where:** The right panel on the review detail page — findings feed with clause cards and the final memo.

**How it works:** The reviewer agent calls `flag_clause` for each substantive clause. Each call emits a `CUSTOM_EVENT` carrying structured clause data. The `FindingsFeed` component renders them as they arrive. The synthesizer calls `complete_review` to emit the final memo card. The layout never changes; only the content.

```
Reviewer calls flag_clause →
  CUSTOM_EVENT { name: 'a2ui', value: ClauseCard { risk: 'high', ... } }
  → FindingsFeed appends a ClauseCard
```

**Use this when:** The structure of what the agent produces is predictable. You know what components you need; the agent just fills them with data.

---

### 2. AG-UI state sync

The agent writes to a shared state object using RFC 6902 JSON Patch operations. Any UI component subscribed to that state re-renders — anywhere on the page, not just in a feed.

**Where:** The live risk badge in the header, which updates mid-review as clauses are found. Clause action decisions made in chat sync back to the clause cards in the feed.

**How it works:** After each `flag_clause`, the pipeline calculates the running max risk level and emits a `STATE_DELTA` event. The `ReviewDetailShell` applies the patch via `usePageAgentState`. The header reads `sessionState.overallRisk` and re-renders. When the agent records a clause decision via chat, it emits a `STATE_DELTA` with path `/clauseActions/{clauseType}` — the clause card updates without a page refresh.

```
Reviewer finds high-risk clause →
  STATE_DELTA [{ op: "replace", path: "/overallRisk", value: "high" }]
  → header risk badge turns red immediately

User accepts clause via UI button →
  clauseActions["Indemnification"] = "accepted" written to shared state
  → next chat message includes this automatically, agent already knows
```

**Use this when:** The agent needs to update something that lives outside a feed — a header, a sidebar, a status indicator — or when user actions need to flow back to the agent without explicit chat messages.

---

### 3. A2UI dynamic workspace

The agent decides *what component to render* based on the current state of the work. The left panel is not a fixed layout — it is entirely composed by the agent, and the composition changes as the pipeline progresses through stages.

**Where:** The left panel on the review detail page.

**How it works:** At each key pipeline milestone, the agent emits a `CUSTOM_EVENT { name: 'a2ui-workspace', value: A2UIWorkspaceComponent }`. The `WorkspacePanel` component receives the latest value and renders whichever component was specified. There are three registered workspace components:

| Stage | A2UI component emitted | What it shows |
|---|---|---|
| Classifier completes | `ContractIdentityCard` | Contract type, parties, direction, "watch for" list |
| Each `flag_clause` | `RiskMap` (updated live) | Category-grouped findings with risk bars |
| Synthesizer completes | `NegotiationWorkspace` | Priority-sorted checklist with progress bar |

The agent doesn't control how each component renders — it just names the component and provides the data. The frontend resolves the name against a registry and renders it natively. This keeps a clear trust boundary: the agent declares intent, the app decides presentation.

```
Classifier calls classification_complete →
  CUSTOM_EVENT { name: 'a2ui-workspace', value: {
    type: 'ContractIdentityCard',
    contractType: 'SOW',
    parties: { provider: 'TechWave', client: 'Orion Retail' },
    watchFor: ['Acceptance criteria', 'Scope creep provisions', ...]
  }}
  → WorkspacePanel swaps content, label changes to "Classification"

Each flag_clause call →
  CUSTOM_EVENT { name: 'a2ui-workspace', value: {
    type: 'RiskMap',
    categories: [{ name: 'Liability & Risk', maxRisk: 'high', count: 3 }, ...]
  }}
  → WorkspacePanel re-renders with updated bars
```

**Use this when:** Different states of a workflow warrant genuinely different UI surfaces, not just different data in the same surface. The agent knows which surface is most useful at each point.

---

### 4. Declarative component selection

The global orchestrator agent can pick from a registered component vocabulary and compose novel view layouts — without the app having pre-defined that layout. The agent assembles the view from parts; the frontend renders the parts natively.

**Where:** The global "Ask Lex" FAB on the dashboard.

**How it works:** The orchestrator has a `compose_view` tool. When called, the pipeline emits a `CUSTOM_EVENT { name: 'compose_view' }` with a list of component instances and their data props. `GlobalChatFab` resolves each component name against the client-side registry and renders them in the chat panel — not as text descriptions.

```
User: "Compare my last two reviews"
  → agent calls list_reviews, get_review_details x2
  → agent calls compose_view {
      title: "Contract Comparison",
      components: [
        { type: "ContractSummary", props: { filename: "MSA-DataEdge...", overallRisk: "high", ... } },
        { type: "ContractSummary", props: { filename: "NDA-Vertex...", overallRisk: "medium", ... } }
      ]
    }
  → FAB renders two ContractSummary cards side by side
```

**Use this when:** The agent needs to assemble a view the app doesn't have a pre-built template for — comparisons, summaries across multiple items, ad-hoc dashboards.

---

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

Open [http://localhost:3000](http://localhost:3000). Three sample contracts (MSA, SOW, NDA) are pre-loaded in the ready queue on startup.

---

## Shared state per page

Each page maintains a typed state object automatically included as context in every agent message:

```typescript
// Review page — agent always knows this
interface ReviewSessionState {
  status: 'reviewing' | 'complete' | 'needs_input' | ...;
  overallRisk?: 'high' | 'medium' | 'low';
  findingsCount: number;
  clauseActions: Record<string, 'accepted' | 'redline' | 'escalated'>;
  // ...
}

// Dashboard — orchestrator always knows this
interface DashboardState {
  activeFilter: 'all' | 'active' | 'complete' | 'needs_input';
  totalCount: number;
  highRiskCount: number;
  // ...
}
```

Implemented via the `usePageAgentState<T>` hook in `src/lib/use-page-state.ts`. State flows bidirectionally: agents write via `STATE_DELTA`, users write via `patchState()`, and every chat message automatically includes `serializeState(getSnapshot())` as a context prefix.

---

## AG-UI events used

| Category | Events |
|---|---|
| Lifecycle | `RUN_STARTED` (with `threadId`, `runId`) · `RUN_FINISHED` · `RUN_ERROR` |
| Text | `TEXT_MESSAGE_START` (with `role`) · `TEXT_MESSAGE_CONTENT` (with `delta`) · `TEXT_MESSAGE_END` |
| Tools | `TOOL_CALL_START` (with `toolCallName`) · `TOOL_CALL_END` |
| Steps | `STEP_STARTED` · `STEP_FINISHED` |
| State | `STATE_SNAPSHOT` · `STATE_DELTA` (RFC 6902) |
| Custom | `CUSTOM_EVENT` name `a2ui` — pipeline component events |
| Custom | `CUSTOM_EVENT` name `a2ui-workspace` — A2UI dynamic workspace |
| Custom | `CUSTOM_EVENT` name `compose_view` — declarative component selection |

---

## Key files

```
src/
  types/agui.ts              — AG-UI event types + A2UIWorkspaceComponent types
  lib/
    use-page-state.ts        — usePageAgentState<T> hook
    state-schemas.ts         — ReviewSessionState, DashboardState + serializers
    agent/
      agents.ts              — Agent factory functions + system prompts
      tools.ts               — AgentTool definitions (TypeBox schemas)
      event-translator.ts    — pi-agent-core events → AG-UI events
      global-tools.ts        — Orchestrator tools: list_reviews, start_review, compose_view
    pipeline.ts              — Sequential pipeline + workspace layout builders
    ticket-store.ts          — In-memory ticket queue + SSE pub/sub
    fixtures.ts              — Auto-seeded sample contracts (MSA, SOW, NDA)
  components/
    Dashboard.tsx            — Dashboard with shared DashboardState
    ReviewDetailShell.tsx    — Review detail with shared ReviewSessionState
    WorkspacePanel.tsx       — A2UI dynamic workspace renderer
    ChatWidget.tsx           — Per-review chat + clarification handling
    GlobalChatFab.tsx        — Global orchestrator chat + declarative rendering
    MarkdownMessage.tsx      — Markdown renderer for agent responses
```

## Notes

- **All state is in-memory** — restarting the server clears all tickets and sessions
- **Turbopack cache** — disabled (`turbopackFileSystemCacheForDev: false`) to prevent OOM. If you re-enable it and hit memory issues, delete `.next/`
- **Node >= 22.19.0** required by `@earendil-works/pi-agent-core`
