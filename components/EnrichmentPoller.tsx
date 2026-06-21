"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

/**
 * When the grid has items still awaiting AI enrichment, refresh periodically so
 * tags appear once `enriched` flips. Stops itself after a few rounds. (A simple,
 * reliable alternative to a Realtime subscription for the MVP.)
 */
export default function EnrichmentPoller({ pending }: { pending: boolean }) {
  const router = useRouter();
  const rounds = useRef(0);

  useEffect(() => {
    if (!pending) return;
    rounds.current = 0;
    const id = setInterval(() => {
      rounds.current += 1;
      router.refresh();
      if (rounds.current >= 8) clearInterval(id); // ~24s ceiling
    }, 3000);
    return () => clearInterval(id);
  }, [pending, router]);

  return null;
}
