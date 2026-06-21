"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

/** Minimal real-time search. Debounced; writes ?q= and refreshes the grid. */
export default function SearchBar() {
  const router = useRouter();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("q") ?? "");
  const [, startTransition] = useTransition();
  const first = useRef(true);

  useEffect(() => {
    // Skip the initial mount so we don't redundantly push the current URL.
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const q = value.trim();
      const next = q ? `/?q=${encodeURIComponent(q)}` : "/";
      startTransition(() => router.replace(next));
    }, 250);
    return () => clearTimeout(t);
  }, [value, router]);

  return (
    <input
      type="search"
      data-search
      value={value}
      onChange={(e) => setValue(e.target.value)}
      placeholder="Search…  ( / )"
      className="w-full max-w-xs rounded-lg border border-line bg-surface px-3 py-1.5 text-sm outline-none transition-colors placeholder:text-muted focus:border-accent"
    />
  );
}
