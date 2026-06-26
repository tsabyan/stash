import { NextResponse, after, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { enrichItem } from "@/lib/enrich";
import type { ItemType } from "@/lib/types";

// Cross-origin capture for the browser extension. Unlike /api/items (cookie
// session), this authenticates via a Supabase access token in the
// Authorization header, so it works from a chrome-extension:// origin.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

const schema = z.object({
  type: z.enum(["link", "note", "image", "quote", "file"]).optional(),
  title: z.string().trim().max(500).optional(),
  content: z.string().trim().max(20000).optional(),
  url: z.string().url().optional(),
});

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS });
  }

  // A client scoped to the caller's token — RLS still applies as that user.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: process.env.NEXT_PUBLIC_DB_SCHEMA || "stash" },
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401, headers: CORS });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (!parsed.data.url && !parsed.data.content && !parsed.data.title)) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400, headers: CORS });
  }

  const { title, content, url } = parsed.data;
  const type: ItemType = parsed.data.type ?? (url ? "link" : "note");

  const { data, error } = await supabase
    .from("items")
    .insert({ user_id: user.id, type, title, content, url })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: CORS });
  }

  after(() => enrichItem(data.id));
  return NextResponse.json({ id: data.id }, { status: 201, headers: CORS });
}
