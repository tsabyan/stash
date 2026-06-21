import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listItems } from "@/lib/items";
import { signOut } from "../(auth)/actions";
import CaptureBar from "@/components/CaptureBar";
import MasonryGrid from "@/components/MasonryGrid";
import SearchBar from "@/components/SearchBar";
import EnrichmentPoller from "@/components/EnrichmentPoller";

export const dynamic = "force-dynamic";

/** Main grid (protected). Instant capture + masonry of saved items. */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string }>;
}) {
  const { q, tag } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { items } = await listItems(supabase, { q, tag });
  const pending = items.some((i) => !i.enriched);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <header className="mb-10 flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight">mymind</h1>
        <div className="flex flex-1 items-center justify-end gap-3 text-sm text-muted">
          <SearchBar />
          <span className="hidden sm:inline">{user?.email}</span>
          <form action={signOut}>
            <button
              type="submit"
              className="rounded-md px-2 py-1 transition-colors hover:text-ink"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <CaptureBar />

      {tag && (
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted">
          <span>
            Filtered by <span className="text-ink">#{tag}</span>
          </span>
          <Link href="/" className="underline-offset-2 hover:underline">
            clear
          </Link>
        </div>
      )}

      <MasonryGrid items={items} />
      <EnrichmentPoller pending={pending} />
    </main>
  );
}
