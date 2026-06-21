# Task Breakdown — Phased & Ready to Execute

> Built for vibe coding: do **one task at a time**, top to bottom.
> Don't skip phases. Make sure each task works before moving on.

---

## Phase 0 — Foundation ✅ DONE

- [x] Initialize Next.js + TypeScript + Tailwind project
- [x] Set up Supabase project, store env vars
- [x] Wire up Supabase client in `lib/supabase/` (browser, server, admin)
- [x] Run the initial schema SQL migration (`items`, `tags`, `item_tags`)
- [x] Enable Row Level Security + per-`user_id` policies
- [x] Login page (Supabase Auth) + protect the `(app)` route

## Phase 1 — MVP: Capture & Grid ✅ DONE

- [x] `Item` type in `lib/types.ts`
- [x] `POST /api/items` route (create item, respond instantly)
- [x] `GET /api/items` route (list, newest first)
- [x] `CaptureBar` component — input for text notes
- [x] `MasonryGrid` + `ItemCard` components (render notes)
- [x] Main page shows the grid from the DB
- [x] `POST /api/og` route — fetch Open Graph from a URL
- [x] CaptureBar detects URLs → save as `type: link` + preview
- [x] Image upload to Supabase Storage → `type: image`
- [x] Detail page `/item/[id]` — view, edit, delete
- [x] `SearchBar` + filter via `GET /api/items?q=` (Full-Text Search)

**Checkpoint:** instant capture + a beautiful grid + basic search work. Demo it first.

## Phase 2 — Basic AI ✅ DONE

- [x] AI wrapper in `lib/ai.ts` (server-only)
- [x] `POST /api/enrich` route — generate tags via LLM
- [x] Trigger async enrich after an item is created
- [x] Upsert tags into `tags` + `item_tags` relations
- [x] Show tags on `ItemCard` & detail
- [x] Update the card when `enriched=true` (poll / Supabase Realtime)
- [x] Filter the grid by clicking a tag

**Checkpoint:** new items automatically get relevant tags.

## Phase 3 — Smart Search ✅ DONE

> Free stack: Gemini gemini-embedding-001 @ 768 dims (embeddings) + Tesseract.js
> (OCR, keyless). Migration 0004 re-dimensions the column + adds the HNSW index
> and match_items RPC.

- [x] Generate embeddings during enrich → store in the `vector` column (Gemini, lib/ai.ts)
- [x] Semantic search endpoint (pgvector cosine) — `match_items` RPC
- [x] Combine FTS + semantic (hybrid search) — `searchItems` in lib/items.ts
- [x] OCR for images → fill `ocr_text`, include in search (Tesseract.js, folded into FTS)
- [x] Extract dominant image color → store in `metadata` (done in Phase 5, client-side)

## Phase 4 — Distribution ✅ DONE

- [x] Browser extension (Manifest V3) — "Save to app" button (`extension/`)
- [x] Capture endpoint used by the extension (with auth) — `POST /api/capture` (Bearer token + CORS)
- [x] PWA: manifest + service worker, "Add to Home Screen" (`app/manifest.ts`, `public/sw.js`)
- [x] Share target (mobile) to save from other apps — `share_target` → `GET /share`

## Phase 5 — Polish & Delight ✅ DONE

- [x] Color-based search — dominant color extracted client-side on upload (`lib/color.ts`), filter via `?color=`
- [x] "Serendipity" feed (random old items) — `/everything` + `random_items` RPC (migration 0003)
- [x] Keyboard shortcuts (quick capture, search) — `/` search, `c` capture, `e` serendipity, Esc blur
- [x] Smooth animations & transitions on cards — staggered fade/slide, reduced-motion safe
- [x] Short onboarding for new users — dismissible first-run welcome
- [x] Friendly empty states — distinct empty vs no-results messages

---

## How to Hand a Task to the Agent

A good prompt looks like:
> "Read `CLAUDE.md` and `technical-spec.md`. Do the next unchecked task in `task-breakdown.md` Phase 1: `POST /api/items` route. When done, show the code and how to test it. Don't move on to another task."
