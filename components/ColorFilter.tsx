"use client";

import Link from "next/link";
import { COLOR_SWATCHES } from "@/lib/color";

/** A quiet row of color dots. Click to filter the grid by dominant color. */
export default function ColorFilter({ active }: { active?: string }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {COLOR_SWATCHES.map(({ bucket, hex }) => {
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
