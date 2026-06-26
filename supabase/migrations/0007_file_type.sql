-- Allow a generic `file` item type (PDFs, docs, zips, …) alongside the existing
-- types. The file itself lives in the `media` storage bucket; `media_url` points
-- at it and `metadata` carries the original mime type / size for display.

alter table stash.items
  drop constraint if exists items_type_check;

alter table stash.items
  add constraint items_type_check
  check (type in ('link', 'note', 'image', 'quote', 'file'));
