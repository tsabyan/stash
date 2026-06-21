"use client";

import { useEffect, useState } from "react";

/**
 * Floating button shown once the user scrolls down. Jumps back to the top and
 * focuses the capture bar, so adding/searching is always one tap away.
 */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function toTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Focus the capture bar after the scroll settles.
    setTimeout(() => {
      document.querySelector<HTMLElement>("[data-capture]")?.focus();
    }, 350);
  }

  return (
    <button
      type="button"
      onClick={toTop}
      aria-label="Back to top and add"
      title="Back to top"
      className={`fixed bottom-6 right-6 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
        visible ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      }`}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>
  );
}
