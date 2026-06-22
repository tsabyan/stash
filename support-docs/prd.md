# PRD — Stash (a "Second Brain" App, inspired by mymind)

**Version:** 0.1 (MVP)
**Status:** Draft

---

## 1. Summary

A "second brain" app for saving anything (links, notes, images, quotes) **without having to organize it**. AI handles tagging and search behind the scenes. Private by default, no social features.

## 2. Problem

People save lots of things (bookmarks, screenshots, ideas) but:
- They're too lazy to organize → it becomes a mess and never gets revisited.
- Existing tools (Notion, Evernote) are too complex and require effort.

**Solution:** instant capture + zero-effort organization + smart search.

## 3. Target Users

- Knowledge workers, designers, researchers, creators.
- People who have tried PKM tools but found them too fiddly.

## 4. Value Proposition

> "Save anything in a second. Find it again anytime. Without organizing a thing."

## 5. Goals & Non-Goals

### Goals (MVP)
- Capture an item in < 2 seconds.
- Item appears in the grid instantly without waiting on AI.
- Relevant text search.
- Auto-tagging that feels helpful.

### Non-Goals (MVP — do NOT build yet)
- ❌ Folders / nested organization
- ❌ Collaboration / sharing / social features
- ❌ Native mobile app
- ❌ Semantic search & OCR (next phase)
- ❌ Third-party integrations (Slack, etc.)

## 6. User Stories (MVP)

| # | As a user, I want to... | Acceptance Criteria |
|---|---|---|
| US-1 | save a text note quickly | Simple form; item appears in the grid instantly |
| US-2 | save a link | Paste a URL → preview (title, image, description) is fetched automatically |
| US-3 | upload an image | Drag/drop or pick a file → shows up as a card |
| US-4 | see all items in a grid | Masonry layout, responsive, newest first |
| US-5 | open item details | Click a card → see it in full + edit/delete |
| US-6 | search items | Type in search → real-time results by text/title/tag |
| US-7 | see automatic tags | After saving, tags appear without manual input |
| US-8 | log in & keep data private | Only I can see my items |

## 7. Main Flow

\`\`\`
Open app → (logged in) → see the grid
   │
   ├─ Click "+" / paste / drag → item saved & shown instantly
   │        └─ (async) AI adds tags, preview, etc.
   │
   ├─ Type in search → filtered results
   └─ Click a card → details → edit / delete
\`\`\`

## 8. Success Metrics

- Average capture time < 2 seconds.
- % of items revisited within 30 days (memory retention).
- % of AI tags kept (not deleted) by users → proxy for AI quality.
- Weekly user retention.

## 9. Open Questions

- Is there an item cap on the free tier?
- Which AI model for tagging (cost vs quality)?
- Data encryption strategy to back the privacy claim?
