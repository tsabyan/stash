# CLAUDE.md — Instructions for the AI Coding Agent

> This file is read automatically by AI coding agents (Claude Code, Cursor, etc.).
> Its purpose: keep the agent consistent, focused, and from sprawling.

---

## About the Project

Stash — a "second brain" app (inspired by mymind): save anything (links, notes, images, quotes) without organizing it. AI handles tagging & search behind the scenes. Private, visual, minimal.

Also read: `plan.md`, `prd.md`, `technical-spec.md`, `design-guidelines.md`, `task-breakdown.md`.

## Stack (do NOT change unless asked)

- Next.js 14+ (App Router) + TypeScript (strict)
- Tailwind CSS
- Supabase (Postgres + Auth + Storage)
- AI via a **provider-agnostic adapter** (`lib/ai.ts`), called from the server only. Provider chosen by `AI_PROVIDER` env (Claude / Gemini / OpenRouter).

## Architecture Rules (REQUIRED)

1. **Capture must never be blocked by AI.** Save the item to the DB → respond to the client immediately. AI enrichment runs async afterward.
2. **One polymorphic `items` table** for all types. Don't create separate tables per type.
3. **NO folders.** Organization is via automatic tags, not hierarchy. This is a product decision, not a limitation.
4. **Secrets live on the server only.** `AI_API_KEY` & `SUPABASE_SERVICE_ROLE_KEY` never touch the client.
5. **Row Level Security is on.** Every data query must be isolated per `user_id`.
6. **AI is provider-agnostic.** All AI access goes through neutral functions in `lib/ai.ts` (`generateTags`, `summarize`, `embed`). Never call a provider SDK directly from feature code. Provider is selected via `AI_PROVIDER`. Keep embedding config (`EMBEDDING_PROVIDER`/`EMBEDDING_MODEL`) separate — embeddings are NOT swappable without re-embedding all items.

## AI Cost Rules (keep every request cheap)

Enrichment runs on every saved item, so cost compounds. Follow these:

- Use the **cheapest capable model** for tagging (Haiku / Gemini Flash / a small OpenRouter model). Don't reach for a frontier model to make tags.
- **Trim input:** send only `title + first ~500–800 chars` of cleaned text, not full articles. Prefer existing Open Graph data over re-sending a page.
- **Trim output:** low `max_tokens`, fixed small tag count (3–6), compact JSON, `temperature: 0`.
- **Cache by content hash** — never re-enrich identical content; dedupe repeat URLs.
- Use **prompt caching** for the static tagging system prompt where the provider supports it.
- **Cap per-user usage** with a budget guard.

See `technical-spec.md` sections 8–9 for details.

## Code Conventions

- TypeScript strict; avoid `any`. Shared types in `lib/types.ts`.
- Components: PascalCase (`ItemCard.tsx`). Utils: camelCase.
- Server Components by default; use `"use client"` only when interactivity is needed.
- Style with Tailwind utilities; follow the tokens in `design-guidelines.md`.
- Validate input in route handlers (e.g. with `zod`).
- Handle errors explicitly; never swallow them silently.

## How to Work (important for vibe coding)

- **Do one task from `task-breakdown.md` at a time, not several at once.**
- After a feature is done & working, stop and show the result before continuing.
- Make small, focused changes. Commit per feature.
- **Ask first** before: swapping a major dependency, changing the DB schema, or adding features outside the current task.
- If torn between two approaches, briefly explain the trade-off, then pick the simplest one.

## DON'T (anti scope-creep)

- ❌ Add folders, sharing, collaboration, or social features.
- ❌ Build native mobile in the MVP phase.
- ❌ Call AI from the client.
- ❌ Over-engineer (premature abstractions, microservices, etc.).
- ❌ Add new libraries without a clear reason.

## Commands

```bash
npm run dev      # development
npm run build    # production build
npm run lint     # lint
npm run test     # tests (if any)
```

## Definition of "Done" for a task

- Code runs without errors & lint is clean.
- Matches the acceptance criteria in `prd.md`.
- UI follows `design-guidelines.md`.
- Adds no scope beyond the task.
