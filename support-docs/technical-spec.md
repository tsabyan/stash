# Technical Specification — "Second Brain" App

**Version:** 0.1 (MVP)

---

## 1. Stack (locked for the MVP)

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 14+ (App Router) + TypeScript** | Full-stack in one repo |
| Styling | **Tailwind CSS** | + `clsx` for conditional classes |
| Database | **Postgres (via Supabase)** | + `pgvector` extension for the semantic phase |
| Auth | **Supabase Auth** | Email/password + OAuth |
| Storage | **Supabase Storage** (or Cloudflare R2) | For images/media |
| AI | **Provider-agnostic** (LLM + embeddings) | Behind an adapter; pick Claude / Gemini / OpenRouter via env. Called from server routes, never the client |
| Background job | **Route handler + simple queue** | MVP: async call; later use a queue |
| Deploy | **Vercel** | Native for Next.js |

> Don't swap the stack mid-build without a strong reason. Consistency > premature optimization.

## 2. Architecture (high-level)

```
┌─────────────┐      ┌──────────────────────┐      ┌──────────────┐
│   Browser   │◄────►│  Next.js (App Router) │◄────►│   Supabase   │
│  (React UI) │      │  - Server Components  │      │  Postgres    │
│             │      │  - Route Handlers     │      │  Auth        │
└─────────────┘      │  - AI enrichment      │      │  Storage     │
                     └──────────┬────────────┘      └──────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │  AI Providers   │
                       │  (LLM, embed)   │
                       └─────────────────┘
```

**Principle:** capture writes to the DB **first** (fast); AI enrichment runs **async** afterward.

## 3. Folder Structure

```
/app
  /(auth)
    /login/page.tsx
  /(app)
    /page.tsx              # main grid
    /item/[id]/page.tsx    # item detail
  /api
    /items/route.ts        # GET (list), POST (create)
    /items/[id]/route.ts   # GET, PATCH, DELETE
    /enrich/route.ts       # AI enrichment job (async)
    /og/route.ts           # fetch Open Graph from a URL
/components
  /ItemCard.tsx
  /MasonryGrid.tsx
  /CaptureBar.tsx
  /SearchBar.tsx
  /ItemDetail.tsx
/lib
  /supabase.ts             # client
  /ai.ts                   # AI call wrapper
  /og.ts                   # Open Graph parser
  /types.ts                # shared types
/supabase
  /migrations/*.sql
```

## 4. Database Schema (SQL — ready to use)

```sql
-- Enable extension (for the semantic search phase)
create extension if not exists vector;

-- Main table: one polymorphic table for all item types
create table items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('link','note','image','quote')),
  title       text,
  content     text,                       -- note / quote body
  url         text,                        -- for links
  media_url   text,                        -- for images
  metadata    jsonb default '{}'::jsonb,   -- OG data, dominant color, etc.
  ocr_text    text,                        -- OCR result (later phase)
  embedding   vector(1536),                -- semantic search (later phase)
  enriched    boolean default false,       -- processed by AI yet?
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

create table tags (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade,
  name     text not null,
  unique (user_id, name)
);

create table item_tags (
  item_id uuid references items(id) on delete cascade,
  tag_id  uuid references tags(id) on delete cascade,
  source  text default 'ai' check (source in ('ai','manual')),
  primary key (item_id, tag_id)
);

-- Indexes
create index items_user_created_idx on items (user_id, created_at desc);

-- Full-text search (MVP)
alter table items add column fts tsvector
  generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(content,''))
  ) stored;
create index items_fts_idx on items using gin (fts);

-- RLS: users can only access their own data (REQUIRED)
alter table items enable row level security;
create policy "own items" on items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- (apply similar policies to tags & item_tags)
```

## 5. API Routes (contract)

| Method | Path | Function |
|---|---|---|
| `GET` | `/api/items?q=&cursor=` | List items (search + pagination) |
| `POST` | `/api/items` | Create item; respond instantly, trigger async enrich |
| `GET` | `/api/items/[id]` | Item detail |
| `PATCH` | `/api/items/[id]` | Update item |
| `DELETE` | `/api/items/[id]` | Delete item |
| `POST` | `/api/og` | Body: `{ url }` → Open Graph metadata |
| `POST` | `/api/enrich` | Body: `{ itemId }` → run AI tagging, etc. |

## 6. AI Enrichment Pipeline

```
POST /api/items  (item saved, enriched=false)
        │  respond 201 to client IMMEDIATELY
        ▼
trigger POST /api/enrich { itemId }   (fire-and-forget / queue)
        │
        ├─ link  → fetch OG → store in metadata
        ├─ image → (phase 3) OCR + dominant color
        ├─ all   → generate tags via LLM → upsert tags + item_tags
        └─ set enriched=true
```

The UI polls or uses Supabase Realtime to update the card when `enriched` changes.

## 7. Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # server-side only

# AI provider is swappable — see section 9
AI_PROVIDER=openrouter         # 'claude' | 'gemini' | 'openrouter'
AI_API_KEY=                    # key for the chosen LLM provider; server-side only
AI_TAGGING_MODEL=              # a cheap/small model (see section 10)
EMBEDDING_PROVIDER=openai      # locked once chosen — see section 9
EMBEDDING_API_KEY=             # server-side only
EMBEDDING_MODEL=text-embedding-3-small
```

> **Security rule:** AI & service-role keys are NEVER used on the client. All AI calls go through server routes.

## 8. Provider-Agnostic AI Design

All AI access goes through a single adapter in `lib/ai.ts`. The rest of the app only calls neutral functions and never knows which provider is behind them:

```ts
// lib/ai.ts — provider chosen via env; the rest of the app doesn't care
const PROVIDER = process.env.AI_PROVIDER; // 'claude' | 'gemini' | 'openrouter'

export async function generateTags(text: string): Promise<string[]> { /* ...route to provider... */ }
export async function summarize(text: string): Promise<string>     { /* ... */ }
export async function embed(text: string): Promise<number[]>        { /* ... */ }
```

Guidelines:
- **LLM tasks (tagging, summaries) are freely swappable.** OpenRouter is recommended as the default because one OpenAI-compatible API proxies many models (Claude, Gemini, GPT, Llama). Switching model is usually a one-line `AI_TAGGING_MODEL` change.
- **Embeddings are NOT freely swappable.** The `embedding vector(N)` column dimension is tied to a specific model (dimensions and vector spaces differ between models). Pick one embedding model and stay on it. Changing it later requires re-embedding every existing item, so keep `EMBEDDING_PROVIDER`/`EMBEDDING_MODEL` separate from the LLM config.
- You can mix providers (e.g. OpenRouter for tagging, a different provider for embeddings).

## 9. Cost Minimization (per request)

The enrichment pipeline runs on every saved item, so per-request cost compounds fast. Rules to keep each call cheap:

1. **Use the cheapest capable model for tagging.** Tagging/classification does not need a frontier model — use a small/fast tier (e.g. Claude Haiku, Gemini Flash, or a small model on OpenRouter). Reserve bigger models only for summaries if needed.
2. **Minimize input tokens.** Don't send full articles. Strip HTML/boilerplate and send only `title + first ~500–800 chars` of cleaned text. For links, prefer the already-fetched Open Graph title/description over re-sending the page.
3. **Minimize output tokens.** Cap `max_tokens` low (tags need very little). Ask for a fixed small number of tags (e.g. 3–6) returned as compact JSON, with `temperature: 0`.
4. **Cache by content hash.** Compute a hash of the cleaned content; if an identical item was already enriched, reuse its tags instead of calling the model again. Also dedupe repeat URLs.
5. **Use prompt caching where supported.** Keep the tagging system prompt static and enable provider prompt caching (e.g. Claude) so the instruction tokens aren't re-billed every request.
6. **Batch backfills.** When re-tagging many old items, batch them rather than one call per item.
7. **Embed once, embed lean.** Generate the embedding a single time during enrichment; embedding short text (title + snippet) is cheaper than embedding full bodies.
8. **Cap per user.** Add a daily/usage budget guard so a single user can't run up unbounded AI cost.

> Net effect: a typical tag enrichment should be a tiny prompt (a few hundred input tokens, ~20–50 output tokens) on a cheap model — fractions of a cent per item.

## 10. Performance Notes

- Capture must feel instant → write to DB first, AI later.
- Images: compress/resize before storing; serve via CDN.
- Grid: use cursor-based pagination, don't load everything at once.
