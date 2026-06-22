import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listItems, searchItems, listColorBuckets } from "@/lib/items";
import { signOut } from "../(auth)/actions";
import CaptureBar from "@/components/CaptureBar";
import MasonryGrid from "@/components/MasonryGrid";
import SearchBar from "@/components/SearchBar";
import ColorFilter from "@/components/ColorFilter";
import EnrichmentPoller from "@/components/EnrichmentPoller";
import KeyboardShortcuts from "@/components/KeyboardShortcuts";
import Onboarding from "@/components/Onboarding";
import BackToTop from "@/components/BackToTop";

export const dynamic = "force-dynamic";

/** Main grid (protected). Instant capture + masonry of saved items. */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string; color?: string }>;
}) {
  const { q, tag, color } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ items }, colorBuckets] = await Promise.all([
    q
      ? searchItems(supabase, { q, tag, color })
      : listItems(supabase, { tag, color }),
    listColorBuckets(supabase),
  ]);
  const pending = items.some((i) => !i.enriched);
  const filtered = Boolean(q || tag || color);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <header className="sticky top-0 z-20 -mx-6 mb-10 flex items-center justify-between gap-4 border-b border-line/60 bg-page/80 px-6 py-3 backdrop-blur">
        <h1 className="text-xl font-semibold tracking-tight">Stash</h1>
        <div className="flex flex-1 items-center justify-end gap-3 text-sm text-muted">
          <SearchBar />
          <Link
            href="/everything"
            title="Serendipity (e)"
            className="hidden rounded-md px-2 py-1 transition-colors hover:text-ink sm:inline"
          >
            Serendipity
          </Link>
          <span className="hidden md:inline">{user?.email}</span>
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

      {colorBuckets.length > 0 && (
        <div className="mt-6">
          <ColorFilter available={colorBuckets} active={color} />
        </div>
      )}

      {(tag || color || q) && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
          <span>
            Filtered by{" "}
            <span className="text-ink">
              {tag ? `#${tag}` : color ? color : `“${q}”`}
            </span>
          </span>
          <Link href="/" className="underline-offset-2 hover:underline">
            clear
          </Link>
        </div>
      )}

      {items.length === 0 && !filtered ? (
        <Onboarding />
      ) : (
        <MasonryGrid
          items={items}
          emptyTitle={filtered ? "No matches." : "Nothing saved yet."}
          emptyHint={
            filtered
              ? "Try a different search, tag, or color."
              : "Paste a link, a note, or a quote above."
          }
        />
      )}

      <EnrichmentPoller pending={pending} />
      <KeyboardShortcuts />
      <BackToTop />
    </main>
  );
}
