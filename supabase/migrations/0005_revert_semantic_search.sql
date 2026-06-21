-- Revert Phase 3 (smart search). Removes embeddings + the semantic RPC and
-- restores full-text search to title + content only. ocr_text column is kept
-- (it was part of the original schema) but no longer feeds FTS.

drop function if exists match_items(vector, int);
drop index if exists items_embedding_idx;
alter table items drop column if exists embedding;

-- Restore the FTS generated column without ocr_text.
drop index if exists items_fts_idx;
alter table items drop column if exists fts;
alter table items add column fts tsvector
  generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(content,''))
  ) stored;
create index items_fts_idx on items using gin (fts);
