"use client";

import { useEffect, useState } from "react";

const KEY = "mymind_onboarded";

/** A calm first-run welcome. Shown until dismissed (remembered locally). */
export default function Onboarding() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Client-only: localStorage isn't available during SSR.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(localStorage.getItem(KEY) !== "1");
  }, []);

  if (!show) return null;

  function dismiss() {
    localStorage.setItem(KEY, "1");
    setShow(false);
  }

  return (
    <div className="mx-auto mt-10 max-w-2xl rounded-card border border-line bg-surface p-6 text-center">
      <h2 className="text-lg font-semibold tracking-tight">Welcome to mymind</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">
        Save anything — paste a link, jot a note, or drop an image above. No
        folders, no filing. Tags appear on their own, and search finds it later.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted">
        <span><kbd className="rounded bg-page px-1.5 py-0.5">c</kbd> capture</span>
        <span><kbd className="rounded bg-page px-1.5 py-0.5">/</kbd> search</span>
        <span><kbd className="rounded bg-page px-1.5 py-0.5">e</kbd> serendipity</span>
      </div>
      <button
        onClick={dismiss}
        className="mt-5 rounded-lg border border-line px-3 py-1.5 text-sm transition-colors hover:border-accent"
      >
        Got it
      </button>
    </div>
  );
}
