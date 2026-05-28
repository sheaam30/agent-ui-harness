# Architecture

Agent UI Harness is built around one idea: the UI and the agent share the same state. Neither is a passive recipient of the other's output — both read from and write to a common model of what's happening on screen.

---

## Layers

```mermaid
flowchart TB
    classDef browser fill:#EEF3FA,stroke:#93B4D9,color:#1A3557
    classDef protocol fill:#F0F4EE,stroke:#7FAD72,color:#1A3A12
    classDef api fill:#FAF3EE,stroke:#D9AA72,color:#4A2800
    classDef agent fill:#F4EEFC,stroke:#A87DD9,color:#2E0B5A
    classDef store fill:#FAFAF8,stroke:#B0ADA8,color:#3A3835
    classDef llm fill:#FDF2F1,stroke:#D98080,color:#5A1A1A

    subgraph BROWSER["  Browser  "]
        direction LR
        DASH["Dashboard\n─────────\nMetrics · Queue\nActivity Feed"]:::browser
        REVIEW["Review Detail\n─────────\nPipeline Status\nFindings Feed"]:::browser
        CHAT["Chat Widgets\n─────────\nChatWidget\nGlobalChatFab"]:::browser
    end

    subgraph PROTO["  AG-UI Protocol  "]
        direction LR
        EVENTS["Event Stream (SSE)\n─────────────────\nRUN_STARTED · TEXT_MESSAGE_*\nTOOL_CALL_* · STEP_* · CUSTOM_EVENT"]:::protocol
        STATE["Shared State\n─────────────────\nSTATE_SNAPSHOT\nSTATE_DELTA  (RFC 6902)"]:::protocol
    end

    subgraph API["  Next.js API Routes  "]
        direction LR
        TICKET_API["/api/tickets\n─────────────\nCRUD · SSE stream\nPATCH clause actions"]:::api
        PIPELINE_API["/api/run · /api/clarify\n─────────────\nTrigger pipeline\nResume interrupt"]:::api
        CHAT_API["/api/chat · /api/orchestrator\n─────────────\nPer-review chat\nGlobal queue ops"]:::api
    end

    subgraph AGENTS["  Agent Layer  "]
        direction LR
        CLASSIFIER["Classifier\n──────────\nIdentify type\nparties · direction"]:::agent
        REVIEWER["Reviewer\n──────────\nClause-by-clause\nrisk assessment"]:::agent
        SYNTHESIZER["Synthesizer\n──────────\nExecutive memo\nrecommendations"]:::agent
        ORCHESTRATOR["Orchestrators\n──────────\nPer-review Q&A\nGlobal queue ops"]:::agent
        CLASSIFIER --> REVIEWER --> SYNTHESIZER
    end

    subgraph STORES["  In-Memory State  "]
        direction LR
        TICKETS["Ticket Store\n──────────\nQueue · Findings\nClause actions · SSE pub/sub"]:::store
        SESSIONS["Session Store\n──────────\nAgent state\nPipeline progress"]:::store
    end

    subgraph LLM["  LLM Provider  "]
        PROVIDER["OpenAI-compatible Endpoint\n─────────────────────────\nLLM_BASE_URL · LLM_MODEL · LLM_API_KEY"]:::llm
    end

    BROWSER <-->|"AG-UI events\nstate context"| PROTO
    PROTO <-->|"SSE streams\nHTTP POST"| API
    API <-->|"read / write"| STORES
    API --> AGENTS
    AGENTS <-->|"tool results\nstate deltas"| STORES
    AGENTS -->|"streaming completions"| LLM
```

---

## The three interaction mechanics

The architecture is designed to prove three specific patterns that go beyond the standard chat-in-a-box model.

### 1 · Agent → whole page

The agent emits `STATE_DELTA` events (RFC 6902 JSON Patch) that can update any subscribed component — not just a chat feed. Components hold no private state for agent-written data; they subscribe to a shared `usePageAgentState<T>` hook.

```
Reviewer agent calls flag_clause
  → STATE_DELTA [{ op: "replace", path: "/overallRisk", value: "high" }]
  → ReviewDetailShell.applyDelta()
  → Header risk badge turns red — immediately, mid-review
```

### 2 · Page → agent (implicit)

Every chat message automatically includes the current page state as a formatted context block. The agent knows what the user has done in the interface without being told.

```
User clicks "Escalate" on Liability Cap clause
  → clauseActions["Liability Cap"] = "escalated"
  → next message serialized as:
    [Page: Contract Review — MSA-DataEdge.docx]
    User decisions:
      • Liability Cap → escalated for legal review
      ...
  → agent answers "what's left?" knowing Liability Cap is already handled
```

### 3 · Agent picks components

The global orchestrator can emit a `compose_view` custom event that references registered UI components by name. The renderer resolves names against a client-side registry and renders native React components — not text descriptions.

```
User: "compare my last two reviews"
  → agent calls list_reviews, get_review_details x2
  → agent calls compose_view { components: [ContractSummary, ContractSummary] }
  → FAB renders two ContractSummary cards with live data
```

---

## Data flow

### Contract review pipeline

```
Upload (PDF/DOCX)
  → text extraction (/api/upload)
  → Ticket created, status: queued
  → User clicks ▶ Start (or tells Lex to start it)
  → /api/run → processTicket()
      │
      ├─ Classifier Agent
      │    tools: update_stage, classification_complete, request_clarification
      │    emits: STEP_STARTED/FINISHED, STATE_DELTA (contractType, parties)
      │
      ├─ Reviewer Agent
      │    tools: update_stage, flag_clause, request_clarification
      │    emits: STEP_STARTED/FINISHED, STATE_DELTA (overallRisk), ClauseCard events
      │
      └─ Synthesizer Agent
           tools: update_stage, complete_review
           emits: ReviewMemo event, RUN_FINISHED
```

### Shared state per page

Each page defines a typed state schema. The `usePageAgentState<T>` hook manages it:

```typescript
// Review detail page
interface ReviewSessionState {
  status: TicketStatus
  overallRisk?: 'high' | 'medium' | 'low'
  findingsCount: number
  highRiskCount: number
  mediumRiskCount: number
  clauseActions: Record<string, 'accepted' | 'redline' | 'escalated'>
  pendingQuestion?: { question: string; options: string[] }
}

// Dashboard
interface DashboardState {
  activeFilter: FilterTab
  totalCount: number
  activeCount: number
  completeCount: number
  highRiskCount: number
  needsInputCount: number
}
```

Agent writes to state via `STATE_DELTA`. User actions write to state via `patchState()`. Every chat message includes `serializeState(getSnapshot())` as a context prefix.

---

## Key files

| File | Purpose |
|---|---|
| `src/types/agui.ts` | AG-UI event type definitions (spec-compliant) |
| `src/lib/use-page-state.ts` | `usePageAgentState<T>` hook — the core abstraction |
| `src/lib/state-schemas.ts` | `ReviewSessionState`, `DashboardState` + serializers |
| `src/lib/pipeline.ts` | Sequential agent orchestration |
| `src/lib/agent/agents.ts` | Agent factory functions + system prompts |
| `src/lib/agent/tools.ts` | AgentTool definitions (TypeBox schemas) |
| `src/lib/agent/global-tools.ts` | Orchestrator tools: `list_reviews`, `start_review`, `compose_view` |
| `src/lib/agent/event-translator.ts` | pi-agent-core events → AG-UI events |
| `src/lib/ticket-store.ts` | In-memory ticket queue + SSE pub/sub |
| `src/lib/session-store.ts` | In-memory agent session state |
| `src/lib/fixtures.ts` | Sample contracts for the auto-seeded ready queue |
| `src/components/Dashboard.tsx` | Dashboard with `DashboardState` |
| `src/components/ReviewDetailShell.tsx` | Review detail with `ReviewSessionState` |
| `src/components/ChatWidget.tsx` | Per-review chat — injects state snapshot |
| `src/components/GlobalChatFab.tsx` | Global orchestrator chat + declarative rendering |
| `src/components/MarkdownMessage.tsx` | Markdown renderer for agent responses |

---

## AG-UI compliance

All events follow the [AG-UI protocol spec](https://docs.ag-ui.com):

| Category | Events used |
|---|---|
| Lifecycle | `RUN_STARTED` (with `threadId`, `runId`) · `RUN_FINISHED` · `RUN_ERROR` |
| Text | `TEXT_MESSAGE_START` (with `role`) · `TEXT_MESSAGE_CONTENT` (with `delta`) · `TEXT_MESSAGE_END` |
| Tools | `TOOL_CALL_START` (with `toolCallName`) · `TOOL_CALL_END` · `TOOL_CALL_RESULT` |
| Steps | `STEP_STARTED` · `STEP_FINISHED` |
| State | `STATE_SNAPSHOT` · `STATE_DELTA` |
| Custom | `CUSTOM_EVENT` (name: `a2ui` for pipeline components, `compose_view` for declarative UI) |
