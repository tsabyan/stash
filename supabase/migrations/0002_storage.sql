-- Media storage for uploaded images. Files live under a per-user folder
-- (`<user_id>/<file>`); policies isolate writes to the owner. Bucket is public
-- read so images can be served directly via CDN URLs.

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

-- Public read of the media bucket.
drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects
  for select using (bucket_id = 'media');

-- A user may only write/update/delete objects inside their own folder.
drop policy if exists "media owner write" on storage.objects;
create policy "media owner write" on storage.objects
  for insert with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "media owner modify" on storage.objects;
create policy "media owner modify" on storage.objects
  for update using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "media owner delete" on storage.objects;
create policy "media owner delete" on storage.objects
  for delete using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
