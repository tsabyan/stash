import type { Item, ItemAttachment } from "./types";

/**
 * Normalize an item's attachments. New items store an array in
 * `metadata.attachments`; older single-file items only have `media_url`, so we
 * synthesize a one-element list from it. Links (OG image) are not attachments.
 */
export function getAttachments(
  item: Pick<Item, "metadata" | "media_url" | "type" | "title">
): ItemAttachment[] {
  const raw = (item.metadata as { attachments?: unknown })?.attachments;
  if (Array.isArray(raw) && raw.length) return raw as ItemAttachment[];
  if (item.media_url && item.type !== "link") {
    return [
      {
        url: item.media_url,
        kind: item.type === "image" ? "image" : "file",
        name: item.title ?? (item.type === "image" ? "Image" : "File"),
      },
    ];
  }
  return [];
}

export function attachmentCounts(atts: ItemAttachment[]) {
  const images = atts.filter((a) => a.kind === "image").length;
  const files = atts.length - images;
  return { images, files };
}

/** "1 image · 2 files" — short summary for cards. */
export function summarizeAttachments(atts: ItemAttachment[]): string {
  const { images, files } = attachmentCounts(atts);
  const parts: string[] = [];
  if (images) parts.push(`${images} image${images > 1 ? "s" : ""}`);
  if (files) parts.push(`${files} file${files > 1 ? "s" : ""}`);
  return parts.join(" · ");
}
