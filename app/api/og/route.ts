import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fetchOpenGraph } from "@/lib/og";

const schema = z.object({ url: z.string().url() });

/** POST /api/og — body { url } → Open Graph metadata. Auth-gated to curb SSRF abuse. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  const og = await fetchOpenGraph(parsed.data.url);
  return NextResponse.json(og);
}
