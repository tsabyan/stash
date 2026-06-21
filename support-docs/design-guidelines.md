# Design Guidelines — "Second Brain" App

> This app is **sold by how it looks**. Aesthetics = product. These guidelines keep the UI calm, visual, and minimal like mymind.

---

## Design Principles

1. **Calm.** Lots of whitespace. No visual clutter, no UI that shouts.
2. **Content is the star.** Minimal chrome/UI; let the cards do the talking.
3. **Instant & responsive.** Every interaction feels fast and smooth.
4. **Visual first.** Images and previews are shown large and clear.
5. **No cognitive load.** No folders, nested menus, or confusing settings.

## Color Palette

A clean style with neutral backgrounds. Example tokens (adjust to taste):

\`\`\`
--bg            #FAFAF8   (warm off-white)
--surface       #FFFFFF   (cards)
--text          #1A1A1A
--text-muted    #6B6B6B
--border        #ECECEC
--accent        #2D2D2D   (dark accent, not a loud color)
\`\`\`

- Support **dark mode** from the start (dark mode feels premium for this kind of app).
- Bold color comes only from **user content** (images), not from the UI.

## Typography

- A clean sans-serif (e.g. Inter, or a system font stack).
- Simple hierarchy: heading, body, caption. Don't use too many sizes.
- Generous line-height for comfortable reading.

\`\`\`
Heading   ~20–24px, semibold
Body      ~15–16px, regular
Caption   ~13px, muted
\`\`\`

## Layout & Spacing

- **Masonry grid** (Pinterest-style columns) — the heart of the app.
- Responsive: 1 column (mobile) → 2–4 columns (desktop).
- Consistent gap between cards (e.g. 16px).
- Spacing scale in multiples of 4px (4, 8, 12, 16, 24, 32).
- Soft border-radius on cards (e.g. 12px).

## Key Components

| Component | Design notes |
|---|---|
| `ItemCard` | Variable height (masonry). Subtle shadow, slight lift on hover. Images cropped cleanly; notes shown as text; links shown with thumbnail + domain. |
| `CaptureBar` | One prominent input at the top/center. "Paste anything here." Auto-detects content type. |
| `SearchBar` | Minimal, real-time results. |
| `Tag chip` | Small, muted pill, not dominant. |
| `ItemDetail` | A calm modal or page; large content centered, actions (edit/delete) hidden until needed. |
| `Empty state` | Friendly & inviting, not coldly empty. |

## Interaction & Animation

- Smooth, fast transitions (150–250ms). Avoid over-animating.
- New items appear with a gentle fade/slide.
- Card hover: very subtle elevation & scale.
- Drag-and-drop for image upload.
- Loading: skeleton/placeholders, not a distracting spinner.

## Accessibility

- Adequate text contrast (WCAG AA).
- Full keyboard navigation; visible focus.
- Alt text for images (can be filled from the AI caption).

## Inspiration

mymind, Pinterest (grid), Things (calmness), Linear (smoothness & speed).

> Taste check: if the UI starts feeling "busy" or "heavy," step back and simplify. Calm wins.
