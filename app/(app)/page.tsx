import { createClient } from "@/lib/supabase/server";
import { signOut } from "../(auth)/actions";

/**
 * Main grid (protected). Phase 0 placeholder — the masonry grid, capture bar,
 * and search land in Phase 1.
 */
export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">mymind</h1>
        <div className="flex items-center gap-3 text-sm text-muted">
          <span>{user?.email}</span>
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

      <section className="mt-24 text-center text-muted">
        <p className="text-base">Nothing here yet.</p>
        <p className="mt-1 text-sm">
          Capture and the grid arrive in Phase 1.
        </p>
      </section>
    </main>
  );
}
