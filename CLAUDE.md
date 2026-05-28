@AGENTS.md

# Agent UI Harness — Claude Code Notes

## Running the app

```bash
npm run dev   # starts on http://localhost:3000
```

Requires `.env.local` with `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`. See `.env.local.example`.

## Key architecture facts

- **Next.js 16** — This version has breaking changes vs. your training data. Read `node_modules/next/dist/docs/` before touching routing, config, or server components.
- **All state is in-memory** — `ticket-store.ts` and `session-store.ts` use plain `Map`s. Restart = all data lost. No database.
- **AG-UI protocol** — agent → UI communication uses the AG-UI event protocol (`src/types/agui.ts`). SSE endpoints push these events; React components consume them.
- **Three-agent pipeline**: Classifier → Reviewer → Synthesizer. Each is a separate `Agent` instance from `@earendil-works/pi-agent-core`. Pipeline state lives in `session-store.ts`.
- **LLM provider** — any OpenAI-compatible endpoint. Set `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` in `.env.local`. Configured in `agents.ts`.

## Known footguns

### Turbopack cache OOM
Next.js 16.1+ enables Turbopack filesystem caching by default. The cache (`/.next/dev/cache/turbopack/`) grows to 200MB+ across dev sessions and is loaded into RAM on every startup — this will OOM a laptop.

**Fix applied**: `turbopackFileSystemCacheForDev: false` in `next.config.ts`.

If you re-enable it and hit OOM again: `rm -rf .next` and restart.

### pdf-parse in serverExternalPackages
`pdf-parse` must stay in `serverExternalPackages` in `next.config.ts`. If Turbopack bundles it, it pulls in a large binary that breaks the server build.

### ESM-only packages
`@earendil-works/pi-agent-core` and `@earendil-works/pi-ai` are ESM-only (`"type": "module"`). They must stay in `serverExternalPackages` or Next.js will fail to load them.

## API routes summary

| Route | Method | Purpose |
|---|---|---|
| `/api/upload` | POST | Extract text from PDF/DOCX, return `{ text, filename, wordCount }` |
| `/api/tickets` | GET | List all tickets |
| `/api/tickets` | POST | Create ticket + trigger pipeline |
| `/api/tickets/[id]` | GET | Get single ticket |
| `/api/tickets/[id]/events` | GET | SSE stream of AG-UI events for this ticket |
| `/api/tickets/[id]/clarify` | POST | Resume interrupted pipeline with user answer |
| `/api/run` | POST | Trigger pipeline for existing ticket |
| `/api/chat` | POST | Chat with orchestrator agent post-review |
| `/api/review` | POST | Legacy: single-shot review without ticket queue |
