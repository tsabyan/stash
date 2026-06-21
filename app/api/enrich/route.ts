import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { enrichItem } from "@/lib/enrich";

const schema = z.object({ itemId: z.string().uuid() });

/** POST /api/enrich { itemId } — run AI tagging. Used for manual retry; the
 *  create route enriches automatically. Verifies the caller owns the item. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid itemId" }, { status: 400 });
  }

  // RLS-scoped read confirms ownership before the admin-level enrich runs.
  const { data: owned } = await supabase
    .from("items")
    .select("id")
    .eq("id", parsed.data.itemId)
    .maybeSingle();
  if (!owned) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await enrichItem(parsed.data.itemId);
  return NextResponse.json({ ok: true });
}
