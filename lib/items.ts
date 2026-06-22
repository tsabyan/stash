import type { SupabaseClient } from "@supabase/supabase-js";
import type { ItemsPage, ItemWithTags } from "@/lib/types";

// Schema-agnostic client type (the app targets a custom Postgres schema, so the
// default "public"-typed SupabaseClient doesn't match).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DbClient = SupabaseClient<any, any, any>;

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
 * Keyword search: full-text matches on title/content first, then items whose
 * tag name contains the query (so "ind" finds #indonesia, "social" finds
 * #social media). Results are deduped, keyword matches ranked ahead of
 * tag-only matches.
 */
export async function searchItems(
  supabase: DbClient,
  opts: { q: string; tag?: string | null; color?: string | null }
): Promise<ItemsPage> {
  const keyword = await listItems(supabase, opts);
  const seen = new Set(keyword.items.map((i) => i.id));

  // Tag-name substring match (drop leading '#' and LIKE wildcards from input).
  const term = opts.q.replace(/[#%_]/g, "").trim();
  let tagItems: ItemWithTags[] = [];

  if (term) {
    const { data } = await supabase
      .from("item_tags")
      .select("item_id, tags!inner(name)")
      .ilike("tags.name", `%${term}%`);
    const ids = [
      ...new Set((data ?? []).map((r: { item_id: string }) => r.item_id)),
    ].filter((id) => !seen.has(id));

    if (ids.length > 0) {
      let q = supabase
        .from("items")
        .select(SELECT)
        .in("id", ids)
        .order("created_at", { ascending: false });
      if (opts.color) q = q.eq("metadata->>color_bucket", opts.color);
      const { data: rows } = await q;
      tagItems = (rows ?? []).map((r) => toItemWithTags(r as ItemRow));
    }
  }

  return {
    items: [...keyword.items, ...tagItems].slice(0, PAGE_SIZE),
    nextCursor: null,
  };
}

export type ItemRow = Record<string, unknown> & {
  created_at: string;
  item_tags?: { source: string; tags: { id: string; name: string } | null }[];
};

/** Distinct color buckets present across the user's items (for the filter). */
export async function listColorBuckets(
  supabase: DbClient
): Promise<string[]> {
  const { data } = await supabase
    .from("items")
    .select("bucket:metadata->>color_bucket")
    .not("metadata->>color_bucket", "is", null);
  return [
    ...new Set(
      (data ?? [])
        .map((r: { bucket: string | null }) => r.bucket)
        .filter((b): b is string => !!b)
    ),
  ];
}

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
  supabase: DbClient,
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
