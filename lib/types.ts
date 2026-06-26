// Shared types. Mirror the DB schema in supabase/migrations.

export type ItemType = "link" | "note" | "image" | "quote" | "file";

export type TagSource = "ai" | "manual";

export interface Tag {
  id: string;
  name: string;
  source: TagSource;
}

/** One uploaded file attached to an item. Items can hold several. */
export interface ItemAttachment {
  url: string;
  kind: "image" | "file";
  name: string;
  size?: number;
  mime?: string | null;
}

export interface Item {
  id: string;
  user_id: string;
  type: ItemType;
  title: string | null;
  content: string | null;
  url: string | null;
  media_url: string | null;
  metadata: Record<string, unknown>;
  ocr_text: string | null;
  enriched: boolean;
  created_at: string;
  updated_at: string;
  // `embedding` is server-only and never sent to the client.
}

/** Item joined with its tags, as rendered in the grid/detail. */
export interface ItemWithTags extends Item {
  tags: Tag[];
}

/** Cursor-paginated list response from GET /api/items. */
export interface ItemsPage {
  items: ItemWithTags[];
  nextCursor: string | null;
}
