import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

const addSchema = z.object({ name: z.string().trim().min(1).max(50) });
const removeSchema = z.object({ tagId: z.string().uuid() });

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** POST /api/items/[id]/tags — add a manual tag (existing or new) to an item. */
export async function POST(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = addSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const name = parsed.data.name;

  // Reuse the tag row if it already exists for this user, else create it.
  const { data: tag, error: tagErr } = await supabase
    .from("tags")
    .upsert({ user_id: user.id, name }, { onConflict: "user_id,name" })
    .select("id, name")
    .single();
  if (tagErr || !tag) {
    return NextResponse.json({ error: tagErr?.message ?? "Failed" }, { status: 400 });
  }

  // Link it to the item (RLS confirms the item is the caller's).
  const { error: linkErr } = await supabase
    .from("item_tags")
    .upsert(
      { item_id: id, tag_id: tag.id, source: "manual" },
      { onConflict: "item_id,tag_id" }
    );
  if (linkErr) return NextResponse.json({ error: linkErr.message }, { status: 400 });

  return NextResponse.json({ tag: { ...tag, source: "manual" } }, { status: 201 });
}

/** DELETE /api/items/[id]/tags — unlink a tag from an item. */
export async function DELETE(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const { supabase, user } = await requireUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = removeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { error } = await supabase
    .from("item_tags")
    .delete()
    .eq("item_id", id)
    .eq("tag_id", parsed.data.tagId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}
