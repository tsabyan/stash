import { NextResponse, after, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enrichItem } from "@/lib/enrich";
import type { ItemType } from "@/lib/types";

/**
 * PWA share target. Other apps share to /share?title=&text=&url=; we save the
 * item (using the logged-in cookie session) and redirect to the grid.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const title = searchParams.get("title") || undefined;
  const text = searchParams.get("text") || undefined;
  let url = searchParams.get("url") || undefined;

  // Some platforms put the shared URL inside `text` instead of `url`.
  if (!url && text) {
    const match = text.match(/https?:\/\/\S+/);
    if (match) url = match[0];
  }

  const home = new URL("/", request.nextUrl.origin);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    // Not signed in → bounce to login.
    return NextResponse.redirect(new URL("/login", request.nextUrl.origin));
  }

  const content = !url ? text : undefined;
  if (!url && !content && !title) {
    return NextResponse.redirect(home);
  }

  const type: ItemType = url ? "link" : "note";
  const { data } = await supabase
    .from("items")
    .insert({ user_id: user.id, type, title, content, url })
    .select("id")
    .single();

  if (data) after(() => enrichItem(data.id));

  return NextResponse.redirect(home);
}
