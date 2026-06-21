import type { ItemWithTags } from "@/lib/types";
import ItemCard from "./ItemCard";

/**
 * Pinterest-style masonry via CSS columns — 1 column on mobile up to 4 on wide
 * screens. Cards keep their natural height.
 */
export default function MasonryGrid({ items }: { items: ItemWithTags[] }) {
  if (items.length === 0) {
    return (
      <div className="mt-24 text-center text-muted">
        <p className="text-base">Nothing saved yet.</p>
        <p className="mt-1 text-sm">Paste a link, a note, or a quote above.</p>
      </div>
    );
  }

  return (
    <div className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}
