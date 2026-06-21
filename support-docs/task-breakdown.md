# Task Breakdown — Phased & Ready to Execute

> Built for vibe coding: do **one task at a time**, top to bottom.
> Don't skip phases. Make sure each task works before moving on.

---

## Phase 0 — Foundation

- [ ] Initialize Next.js + TypeScript + Tailwind project
- [ ] Set up Supabase project, store env vars
- [ ] Wire up Supabase client in `lib/supabase.ts`
- [ ] Run the initial schema SQL migration (`items`, `tags`, `item_tags`)
- [ ] Enable Row Level Security + per-`user_id` policies
- [ ] Login page (Supabase Auth) + protect the `(app)` route

## Phase 1 — MVP: Capture & Grid

- [ ] `Item` type in `lib/types.ts`
- [ ] `POST /api/items` route (create item, respond instantly)
- [ ] `GET /api/items` route (list, newest first)
- [ ] `CaptureBar` component — input for text notes
- [ ] `MasonryGrid` + `ItemCard` components (render notes)
- [ ] Main page shows the grid from the DB
- [ ] `POST /api/og` route — fetch Open Graph from a URL
- [ ] CaptureBar detects URLs → save as `type: link` + preview
- [ ] Image upload to Supabase Storage → `type: image`
- [ ] Detail page `/item/[id]` — view, edit, delete
- [ ] `SearchBar` + filter via `GET /api/items?q=` (Full-Text Search)

**Checkpoint:** instant capture + a beautiful grid + basic search work. Demo it first.

## Phase 2 — Basic AI

- [ ] AI wrapper in `lib/ai.ts` (server-only)
- [ ] `POST /api/enrich` route — generate tags via LLM
- [ ] Trigger async enrich after an item is created
- [ ] Upsert tags into `tags` + `item_tags` relations
- [ ] Show tags on `ItemCard` & detail
- [ ] Update the card when `enriched=true` (poll / Supabase Realtime)
- [ ] Filter the grid by clicking a tag

**Checkpoint:** new items automatically get relevant tags.

## Phase 3 — Smart Search

- [ ] Generate embeddings during enrich → store in the `vector` column
- [ ] Semantic search endpoint (pgvector cosine)
- [ ] Combine FTS + semantic (hybrid search)
- [ ] OCR for images → fill `ocr_text`, include in search
- [ ] Extract dominant image color → store in `metadata`

## Phase 4 — Distribution

- [ ] Browser extension (Manifest V3) — "Save to app" button
- [ ] Capture endpoint used by the extension (with auth)
- [ ] PWA: manifest + service worker, "Add to Home Screen"
- [ ] Share target (mobile) to save from other apps

## Phase 5 — Polish & Delight

- [ ] Color-based search
- [ ] "Serendipity" feed (random old items)
- [ ] Keyboard shortcuts (quick capture, search)
- [ ] Smooth animations & transitions on cards
- [ ] Short onboarding for new users
- [ ] Friendly empty states

---

## How to Hand a Task to the Agent

A good prompt looks like:
> "Read `CLAUDE.md` and `technical-spec.md`. Do the next unchecked task in `task-breakdown.md` Phase 1: `POST /api/items` route. When done, show the code and how to test it. Don't move on to another task."
