"use client";

import Link from "next/link";
import { COLOR_SWATCHES } from "@/lib/color";

/**
 * A quiet row of color dots — only the colors that actually appear in the
 * user's items. Click to filter the grid by dominant color. Renders nothing
 * when no item has a color yet.
 */
export default function ColorFilter({
  available,
  active,
}: {
  available: string[];
  active?: string;
}) {
  const swatches = COLOR_SWATCHES.filter((s) => available.includes(s.bucket));
  if (swatches.length === 0) return null;

  return (
    <div className="flex items-center justify-center gap-2">
      {swatches.map(({ bucket, hex }) => {
        const isActive = active === bucket;
        return (
          <Link
            key={bucket}
            href={isActive ? "/" : `/?color=${bucket}`}
            title={bucket}
            aria-label={`Filter by ${bucket}`}
            className={`h-5 w-5 rounded-full ring-offset-2 ring-offset-page transition-all hover:scale-110 ${
              isActive ? "ring-2 ring-accent scale-110" : "ring-1 ring-line"
            }`}
            style={{ backgroundColor: hex }}
          />
        );
      })}
    </div>
  );
}
