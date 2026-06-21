-- Initial schema for the "second brain" app.
-- One polymorphic `items` table for every type. No folders. RLS isolates
-- every row per user_id.

-- Enable pgvector (used in the semantic-search phase).
create extension if not exists vector;

-- Main table: one polymorphic table for all item types.
create table if not exists items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('link','note','image','quote')),
  title       text,
  content     text,                       -- note / quote body
  url         text,                       -- for links
  media_url   text,                       -- for images
  metadata    jsonb default '{}'::jsonb,  -- OG data, dominant color, etc.
  ocr_text    text,                       -- OCR result (later phase)
  embedding   vector(1536),               -- semantic search (later phase)
  enriched    boolean default false,      -- processed by AI yet?
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

create table if not exists tags (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references auth.users(id) on delete cascade,
  name     text not null,
  unique (user_id, name)
);

create table if not exists item_tags (
  item_id uuid references items(id) on delete cascade,
  tag_id  uuid references tags(id) on delete cascade,
  source  text default 'ai' check (source in ('ai','manual')),
  primary key (item_id, tag_id)
);

-- Indexes.
create index if not exists items_user_created_idx
  on items (user_id, created_at desc);

-- Full-text search (MVP).
alter table items
  add column if not exists fts tsvector
  generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(content,''))
  ) stored;
create index if not exists items_fts_idx on items using gin (fts);

-- Keep updated_at fresh on every update.
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists items_set_updated_at on items;
create trigger items_set_updated_at
  before update on items
  for each row execute function set_updated_at();

-- ── Row Level Security (REQUIRED) ──────────────────────────────────────────

alter table items     enable row level security;
alter table tags      enable row level security;
alter table item_tags enable row level security;

-- items / tags: a user can only touch their own rows.
drop policy if exists "own items" on items;
create policy "own items" on items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own tags" on tags;
create policy "own tags" on tags
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- item_tags has no user_id; isolate via the owning item.
drop policy if exists "own item_tags" on item_tags;
create policy "own item_tags" on item_tags
  for all using (
    exists (
      select 1 from items
      where items.id = item_tags.item_id
        and items.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from items
      where items.id = item_tags.item_id
        and items.user_id = auth.uid()
    )
  );
