import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemsPage, ItemWithTags } from "@/lib/types";
import { embed } from "@/lib/ai";

const SELECT = "*, item_tags(source, tags(id, name))";

export const PAGE_SIZE = 30;

/**
 * Build a prefix `to_tsquery` string from raw user input: each word becomes
 * `word:*` so partial typing matches (e.g. "kenap" → "kenapa"). Strips
 * tsquery operator characters to keep the query safe.
 */
function toPrefixQuery(raw: string): string {
  const words = raw
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  return words.map((w) => `${w}:*`).join(" & ");
}

/**
 * Hybrid search: keyword (prefix FTS) results first, then semantic matches the
 * keyword pass missed (by cosine similarity). Embedding the query finds items
 * by meaning even with no shared words; falls back to keyword-only if the
 * embedding provider is unset/unavailable.
 */
export async function searchItems(
  supabase: SupabaseClient,
  opts: { q: string; tag?: string | null; color?: string | null }
): Promise<ItemsPage> {
  const keyword = await listItems(supabase, opts);
  const keywordIds = new Set(keyword.items.map((i) => i.id));

  const vector = await embed(opts.q);
  let semantic: ItemWithTags[] = [];

  if (vector.length > 0) {
    const { data } = await supabase.rpc("match_items", {
      query_embedding: vector,
      match_count: 30,
    });
    const ids = (data ?? [])
      .filter((r: { similarity: number }) => r.similarity >= 0.5)
      .map((r: { id: string }) => r.id)
      .filter((id: string) => !keywordIds.has(id));

    if (ids.length > 0) {
      let q = supabase.from("items").select(SELECT).in("id", ids);
      if (opts.color) q = q.eq("metadata->>color_bucket", opts.color);
      const { data: rows } = await q;
      const byId = new Map(
        (rows ?? []).map((r) => [(r as { id: string }).id, toItemWithTags(r as ItemRow)])
      );
      // Preserve similarity order from the RPC.
      semantic = ids.map((id: string) => byId.get(id)).filter(Boolean) as ItemWithTags[];
    }
  }

  return {
    items: [...keyword.items, ...semantic].slice(0, PAGE_SIZE),
    nextCursor: null,
  };
}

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
    const tsquery = toPrefixQuery(opts.q);
    // Prefix match so "kenap" finds "kenapa" (simple config does no stemming).
    if (tsquery) query = query.textSearch("fts", tsquery, { config: "simple" });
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
