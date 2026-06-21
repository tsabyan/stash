import "server-only";
import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTags, embed } from "@/lib/ai";
import { ocrImage } from "@/lib/ocr";

/**
 * Enrich a saved item: OCR (images) → tags → embedding. Runs after the capture
 * response (never blocks it). Cheap by design: hashes content and reuses tags
 * from an identical earlier item instead of re-calling the model.
 */
export async function enrichItem(itemId: string): Promise<void> {
  const supabase = createAdminClient();

  const { data: item, error } = await supabase
    .from("items")
    .select("id, user_id, type, title, content, url, media_url, metadata, enriched")
    .eq("id", itemId)
    .single();

  if (error || !item || item.enriched) return;

  const og = (item.metadata ?? {}) as Record<string, unknown>;

  // OCR images so text inside screenshots becomes searchable + taggable.
  let ocrText = "";
  if (item.type === "image" && item.media_url) {
    ocrText = await ocrImage(item.media_url);
    if (ocrText) {
      await supabase.from("items").update({ ocr_text: ocrText }).eq("id", item.id);
    }
  }

  const text = [
    item.title,
    item.content,
    typeof og.description === "string" ? og.description : null,
    ocrText || null,
    item.url,
  ]
    .filter(Boolean)
    .join("\n")
    .trim();

  let tags: string[] = [];

  if (text) {
    const hash = createHash("sha256").update(text).digest("hex");

    // Cache: reuse tags from an identical, already-enriched item for this user.
    const { data: twin } = await supabase
      .from("items")
      .select("item_tags(tags(name))")
      .eq("user_id", item.user_id)
      .eq("enriched", true)
      .eq("metadata->>content_hash", hash)
      .limit(1)
      .maybeSingle();

    const twinTags = (twin?.item_tags ?? []) as { tags: { name: string } | { name: string }[] | null }[];
    const cached = twinTags
      .flatMap((it) => (Array.isArray(it.tags) ? it.tags : it.tags ? [it.tags] : []))
      .map((t) => t.name)
      .filter((n): n is string => !!n);

    tags = cached.length > 0 ? cached : await generateTags(text);

    // Stamp the hash so future identical items hit the cache.
    await supabase
      .from("items")
      .update({ metadata: { ...og, content_hash: hash } })
      .eq("id", item.id);

    // Embed once for semantic search.
    const vector = await embed(text);
    if (vector.length > 0) {
      await supabase.from("items").update({ embedding: vector }).eq("id", item.id);
    }
  }

  if (tags.length > 0) {
    await applyTags(supabase, item.user_id, item.id, tags);
  }

  await supabase.from("items").update({ enriched: true }).eq("id", item.id);
}

async function applyTags(
  supabase: ReturnType<typeof createAdminClient>,
  userId: string,
  itemId: string,
  names: string[]
) {
  // Upsert tag rows (unique per user,name) then link them to the item.
  const { data: tagRows, error } = await supabase
    .from("tags")
    .upsert(
      names.map((name) => ({ user_id: userId, name })),
      { onConflict: "user_id,name" }
    )
    .select("id");

  if (error || !tagRows) return;

  await supabase
    .from("item_tags")
    .upsert(
      tagRows.map((t) => ({ item_id: itemId, tag_id: t.id, source: "ai" })),
      { onConflict: "item_id,tag_id" }
    );
}
