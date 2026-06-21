import type { ItemWithTags } from "@/lib/types";
import ItemCard from "./ItemCard";

/**
 * Pinterest-style masonry via CSS columns — 1 column on mobile up to 4 on wide
 * screens. Cards keep their natural height and fade in gently.
 */
export default function MasonryGrid({
  items,
  emptyTitle = "Nothing saved yet.",
  emptyHint = "Paste a link, a note, or a quote above.",
}: {
  items: ItemWithTags[];
  emptyTitle?: string;
  emptyHint?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="mt-24 text-center text-muted">
        <p className="text-base">{emptyTitle}</p>
        <p className="mt-1 text-sm">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
      {items.map((item, i) => (
        <ItemCard key={item.id} item={item} index={i} />
      ))}
    </div>
  );
}
