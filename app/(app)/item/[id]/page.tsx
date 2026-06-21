import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toItemWithTags, type ItemRow } from "@/lib/items";
import ItemDetail from "@/components/ItemDetail";

export const dynamic = "force-dynamic";

export default async function ItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("items")
    .select("*, item_tags(source, tags(id, name))")
    .eq("id", id)
    .single();

  if (error || !data) notFound();

  return <ItemDetail item={toItemWithTags(data as ItemRow)} />;
}
