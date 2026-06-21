import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { toItemWithTags, type ItemRow } from "@/lib/items";
import MasonryGrid from "@/components/MasonryGrid";

export const dynamic = "force-dynamic";

/** Serendipity — a random handful of saved items, to rediscover old memories. */
export default async function EverythingPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("random_items", { p_limit: 12 });
  const items = (data ?? []).map((row: ItemRow) => toItemWithTags(row));

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <header className="mb-8 flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight">Serendipity</h1>
        <div className="flex items-center gap-3 text-sm text-muted">
          <Link href="/everything" className="rounded-md px-2 py-1 transition-colors hover:text-ink">
            Shuffle
          </Link>
          <Link href="/" className="rounded-md px-2 py-1 transition-colors hover:text-ink">
            ← Grid
          </Link>
        </div>
      </header>

      <p className="mb-8 text-center text-sm text-muted">
        A few things you saved — resurfaced at random.
      </p>

      <MasonryGrid items={items} />
    </main>
  );
}
