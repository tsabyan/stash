import { NextResponse, after, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { listItems } from "@/lib/items";
import { enrichItem } from "@/lib/enrich";
import type { ItemType } from "@/lib/types";

const createSchema = z.object({
  type: z.enum(["link", "note", "image", "quote", "file"]).optional(),
  title: z.string().trim().max(500).optional(),
  content: z.string().trim().max(20000).optional(),
  url: z.string().url().optional(),
  media_url: z.string().url().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/** GET /api/items?q=&cursor= — list the current user's items, newest first. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  try {
    const page = await listItems(supabase, {
      q: searchParams.get("q"),
      cursor: searchParams.get("cursor"),
    });
    return NextResponse.json(page);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Query failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/items — create an item, respond immediately. AI enrich is async (Phase 2). */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { title, content, url, media_url, metadata } = parsed.data;
  if (!content && !url && !media_url && !title) {
    return NextResponse.json({ error: "Empty item" }, { status: 400 });
  }

  // Infer type when not explicit: a URL → link, otherwise a note.
  const type: ItemType = parsed.data.type ?? (url ? "link" : "note");

  const { data, error } = await supabase
    .from("items")
    .insert({ user_id: user.id, type, title, content, url, media_url, metadata })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Enrich after the response is sent — capture is never blocked by AI.
  // Links wait until the client patches in Open Graph data, then trigger
  // enrich via /api/enrich so tags use the page title/description.
  if (type !== "link") after(() => enrichItem(data.id));

  return NextResponse.json({ item: { ...data, tags: [] } }, { status: 201 });
}
