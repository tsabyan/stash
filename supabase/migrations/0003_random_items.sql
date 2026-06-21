-- Serendipity: return a random sample of the caller's items. SECURITY INVOKER
-- (default) so RLS still scopes rows to the current user.

create or replace function random_items(p_limit int default 12)
returns setof items
language sql
stable
as $$
  select * from items
  order by random()
  limit greatest(1, least(p_limit, 50));
$$;
