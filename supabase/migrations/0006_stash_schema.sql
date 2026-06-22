-- Move the app's tables into a dedicated `stash` schema so one Postgres DB can
-- host multiple apps (one schema per app). Data, indexes, RLS policies, the
-- generated fts column, and triggers all move with the tables.

create schema if not exists stash;
grant usage on schema stash to anon, authenticated, service_role;

alter table if exists public.items     set schema stash;
alter table if exists public.tags      set schema stash;
alter table if exists public.item_tags set schema stash;

grant all on all tables    in schema stash to anon, authenticated, service_role;
grant all on all sequences in schema stash to anon, authenticated, service_role;

-- Recreate the serendipity RPC inside stash (SECURITY INVOKER → RLS applies).
drop function if exists public.random_items(int);
create or replace function stash.random_items(p_limit int default 12)
returns setof stash.items
language sql
stable
set search_path = stash, public
as $$
  select * from stash.items
  order by random()
  limit greatest(1, least(p_limit, 50));
$$;
grant execute on function stash.random_items(int) to anon, authenticated, service_role;

-- Tables/sequences added to stash later inherit the same grants.
alter default privileges in schema stash
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema stash
  grant all on sequences to anon, authenticated, service_role;
