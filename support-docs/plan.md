# Development Plan — Stash (a "Second Brain" App, inspired by mymind)

> **Assumptions I'm using** (change these if they don't fit):
> - Initial target: solo / small team, built incrementally (MVP first).
> - First platform: **web app** + **browser extension**, mobile later.
> - Modern TypeScript/JavaScript stack for fast iteration.
> - AI budget uses third-party APIs first (not a self-hosted model).

---

## 1. Vision & Core Concept

Stash is a "second brain" that **saves anything without requiring you to organize it** (inspired by mymind). Its philosophy:

- **Instant capture** — save links, notes, quotes, articles, screenshots, and videos in one click.
- **Zero-effort organization** — no folders. AI tags, groups, and makes everything searchable.
- **Private by default** — single-player, no social/sharing features. This is a *feature*, not a limitation.
- **Visual & calm** — a minimal, beautiful masonry card layout, not tables/databases.
- **Serendipity** — resurfaces old memories at random so they stay useful.

The key differentiator from Notion/Evernote: **radical simplicity + AI working behind the scenes.**

---

## 2. MVP Features (must-haves for the first release)

| Feature | Description |
|---|---|
| Universal capture | Save URLs, text/notes, images, and quotes |
| Auto-preview | Pull title, description, and thumbnail from links (Open Graph) |
| Visual grid | Responsive masonry card layout |
| Full-text search | Search by text, title, note content |
| AI auto-tagging | Automatic tags based on content |
| Detail view | Open a single item to view in full + edit |
| Auth & accounts | Login, private per-user data |

**DEFERRED (do NOT build in the MVP):** native mobile app, collaboration, semantic search, OCR, advanced browser extension, serendipity feature.

---

## 3. Advanced Features (after the MVP proves out)

- **OCR & in-image search** — read text inside screenshots/photos.
- **Semantic search** — search by meaning, not exact words (using embeddings).
- **Color-based search** — a mymind signature; find images by dominant color.
- **Automatic article summaries** — AI summarizes saved pages.
- **Browser extension** — save from anywhere in one click.
- **Serendipity / "everything"** — a random feed of old memories.
- **Mobile share sheet (PWA/native)** — save from your phone.

---

## 4. Recommended Tech Stack

**Frontend**
- Next.js (React + TypeScript)
- Tailwind CSS for styling
- A masonry library (e.g. `react-masonry-css`) or CSS columns

**Backend & Data**
- Supabase (Postgres + Auth + Storage) — fastest for a solo dev, or
- Alternative: Node.js/Nest + Postgres + Cloudflare R2/S3

**Media storage**
- Cloudflare R2 or AWS S3 for images/files

**AI Layer**
- Embeddings (for semantic search) → stored in **pgvector** (a Postgres extension)
- Vision model for OCR & image descriptions
- LLM for auto-tagging & summaries

**Search**
- MVP: Postgres Full-Text Search
- Advanced: hybrid (FTS + pgvector)

**Extension**
- WebExtension API (Manifest V3), sharing code with the web app

---

## 5. Data Model (simple)

```
User
 ├─ id, email, created_at

Item (one table for all types)
 ├─ id, user_id
 ├─ type        (link | note | image | quote)
 ├─ title
 ├─ content     (text / note)
 ├─ url         (for links)
 ├─ media_url   (for images)
 ├─ metadata    (jsonb: OG data, dominant color, etc.)
 ├─ ocr_text    (OCR result, nullable)
 ├─ embedding   (vector, for semantic search)
 ├─ created_at, updated_at

Tag
 ├─ id, user_id, name

ItemTag  (many-to-many)
 ├─ item_id, tag_id, source (ai | manual)
```

A single polymorphic `Item` table makes the grid and search far simpler than separate tables per type.

---

## 6. AI Pipeline (flow when an item is saved)

```
Item saved
   │
   ├─ If link  → fetch Open Graph (title, image, description)
   ├─ If image → OCR + extract dominant color + caption
   ├─ If article → summarize content
   │
   ├─ Generate automatic tags (LLM)
   └─ Generate embedding → store in pgvector
```

Run this **asynchronously** (background job/queue) so the UI stays instant. The item appears first, then gets "enriched" by AI a few seconds later.

---

## 7. Phased Roadmap

### Phase 0 — Foundation (1–2 weeks)
- Set up repo, Next.js, Supabase, basic auth
- `Item` database schema

### Phase 1 — MVP Capture & Grid (2–4 weeks)
- Add notes & links manually
- Fetch Open Graph for link previews
- Masonry grid + detail view
- Basic text search (FTS)

### Phase 2 — Basic AI (2–3 weeks)
- Auto-tagging with an LLM
- Image upload + media storage
- Background job for enrichment

### Phase 3 — Smart Search (2–3 weeks)
- Embeddings + pgvector
- Semantic search (hybrid)
- OCR for images

### Phase 4 — Distribution (2–4 weeks)
- Browser extension
- PWA for mobile (share & save)

### Phase 5 — Polish & Delight
- Color search
- Serendipity feed
- Keyboard shortcuts, animations, onboarding

---

## 8. Business Model

Stash uses a **pure subscription** (no permanent free tier, with a trial), like mymind. Your options:

- **Freemium**: free up to X items, then subscription.
- **Full subscription**: 14-day trial → monthly/annual.
- Factor in per-user AI costs when pricing (OCR + embeddings aren't free).

---

## 9. Challenges & Things to Watch

- **AI costs** can balloon — cap & cache enrichment results.
- **Auto-tagging quality** decides whether the app feels "magical" or messy.
- **Capture speed** is everything; never let AI block the UI.
- **Privacy** should be a selling point — consider encryption & a clear data policy.
- **Scope creep** — the temptation to add folders, sharing, collaboration. Resist it; simplicity is the product.

---

## 10. Concrete First Steps

1. Create a Next.js + Supabase project.
2. Build the `Item` table and an "add note" form.
3. Display all items in a masonry grid.
4. Add Open Graph fetching for links.
5. Only touch AI once capture + grid feel smooth.

> Start with **instant capture and a beautiful grid**. That's the heart of the Stash experience — everything else is a layer on top.
