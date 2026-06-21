import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemsPage, ItemWithTags } from "@/lib/types";

export const PAGE_SIZE = 30;

export type ItemRow = Record<string, unknown> & {
  created_at: string;
  item_tags?: { source: string; tags: { id: string; name: string } | null }[];
};

/** Flatten a joined item row into an ItemWithTags, dropping the embedding. */
export function toItemWithTags(row: ItemRow): ItemWithTags {
  const { item_tags, ...rest } = row;
  delete (rest as Record<string, unknown>).embedding; // server-only, never sent to client
  return {
    ...(rest as unknown as ItemWithTags),
    tags: (item_tags ?? [])
      .filter((it) => it.tags)
      .map((it) => ({
        id: it.tags!.id,
        name: it.tags!.name,
        source: it.source as ItemWithTags["tags"][number]["source"],
      })),
  };
}

/**
 * List the current user's items, newest first. RLS scopes rows to the user.
 * `q` runs full-text search; `cursor` is the created_at of the last seen item.
 */
export async function listItems(
  supabase: SupabaseClient,
  opts: {
    q?: string | null;
    cursor?: string | null;
    tag?: string | null;
    color?: string | null;
  } = {}
): Promise<ItemsPage> {
  // Tag filter: resolve item ids carrying the tag first, so cards still show
  // all of their tags (not just the matched one).
  let tagItemIds: string[] | null = null;
  if (opts.tag) {
    const { data } = await supabase
      .from("item_tags")
      .select("item_id, tags!inner(name)")
      .eq("tags.name", opts.tag);
    tagItemIds = (data ?? []).map((r: { item_id: string }) => r.item_id);
    if (tagItemIds.length === 0) return { items: [], nextCursor: null };
  }

  let query = supabase
    .from("items")
    .select("*, item_tags(source, tags(id, name))")
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);

  if (tagItemIds) query = query.in("id", tagItemIds);
  if (opts.color) query = query.eq("metadata->>color_bucket", opts.color);
  if (opts.q) {
    query = query.textSearch("fts", opts.q, { type: "websearch", config: "simple" });
  }
  if (opts.cursor) query = query.lt("created_at", opts.cursor);

  const { data, error } = await query;
  if (error) throw error;

  const rows = (data ?? []) as ItemRow[];
  const hasMore = rows.length > PAGE_SIZE;
  const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;

  return {
    items: page.map(toItemWithTags),
    nextCursor: hasMore ? page[page.length - 1].created_at : null,
  };
}
