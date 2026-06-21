"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Global shortcuts on the grid:
 *   /  focus search    c  focus capture    e  serendipity    Esc  blur
 * Ignored while typing (except Esc).
 */
export default function KeyboardShortcuts() {
  const router = useRouter();

  useEffect(() => {
    function focus(selector: string) {
      const el = document.querySelector<HTMLElement>(selector);
      el?.focus();
    }

    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable);

      if (e.key === "Escape") {
        (document.activeElement as HTMLElement | null)?.blur();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        focus("[data-search]");
      } else if (e.key === "c") {
        e.preventDefault();
        focus("[data-capture]");
      } else if (e.key === "e") {
        e.preventDefault();
        router.push("/everything");
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return null;
}
