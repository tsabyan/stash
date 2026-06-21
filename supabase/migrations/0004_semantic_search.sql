-- Phase 3 — smart search. Switches the embedding column to 768 dims (Gemini
-- text-embedding-004), folds OCR text into full-text search, indexes the
-- vector for cosine similarity, and adds a semantic match RPC.

-- 1. Re-dimension the embedding column to 768 (no rows embedded yet, so safe).
alter table items drop column if exists embedding;
alter table items add column embedding vector(768);

-- 2. Include ocr_text in full-text search (recreate the generated column).
drop index if exists items_fts_idx;
alter table items drop column if exists fts;
alter table items add column fts tsvector
  generated always as (
    to_tsvector(
      'simple',
      coalesce(title,'') || ' ' || coalesce(content,'') || ' ' || coalesce(ocr_text,'')
    )
  ) stored;
create index items_fts_idx on items using gin (fts);

-- 3. Vector index for cosine similarity search.
create index if not exists items_embedding_idx
  on items using hnsw (embedding vector_cosine_ops);

-- 4. Semantic match RPC. SECURITY INVOKER (default) so RLS scopes to the user.
create or replace function match_items(
  query_embedding vector(768),
  match_count int default 20
)
returns table (id uuid, similarity float)
language sql
stable
as $$
  select i.id, 1 - (i.embedding <=> query_embedding) as similarity
  from items i
  where i.embedding is not null
  order by i.embedding <=> query_embedding
  limit greatest(1, least(match_count, 50));
$$;
