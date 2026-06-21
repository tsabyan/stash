"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ItemWithTags } from "@/lib/types";

/** Calm detail view. Edit/delete actions stay quiet until used. */
export default function ItemDetail({ item }: { item: ItemWithTags }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title ?? "");
  const [content, setContent] = useState(item.content ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const image = typeof item.metadata?.image === "string" ? item.metadata.image : null;

  async function save() {
    setError(null);
    const res = await fetch(`/api/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title || null, content: content || null }),
    });
    if (!res.ok) {
      setError("Failed to save");
      return;
    }
    setEditing(false);
    startTransition(() => router.refresh());
  }

  async function remove() {
    if (!confirm("Delete this item?")) return;
    const res = await fetch(`/api/items/${item.id}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Failed to delete");
      return;
    }
    startTransition(() => router.push("/"));
  }

  return (
    <article className="mx-auto w-full max-w-2xl px-6 py-10">
      <button
        onClick={() => router.push("/")}
        className="mb-8 text-sm text-muted transition-colors hover:text-ink"
      >
        ← Back
      </button>

      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt={item.title ?? ""}
          className="mb-6 w-full rounded-card object-cover"
        />
      )}

      {editing ? (
        <div className="space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-lg font-medium outline-none focus:border-accent"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={10}
            placeholder="Content"
            className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-base outline-none focus:border-accent"
          />
        </div>
      ) : (
        <>
          {item.title && <h1 className="mb-3 text-2xl font-semibold tracking-tight">{item.title}</h1>}
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="mb-4 inline-block text-sm text-muted underline-offset-2 hover:underline"
            >
              {item.url}
            </a>
          )}
          {item.content && (
            <p className="whitespace-pre-wrap text-base leading-relaxed">{item.content}</p>
          )}
        </>
      )}

      {item.tags.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-1.5">
          {item.tags.map((t) => (
            <span key={t.id} className="rounded-full bg-page px-2 py-0.5 text-xs text-muted">
              {t.name}
            </span>
          ))}
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      <div className="mt-10 flex gap-2 text-sm">
        {editing ? (
          <>
            <button
              onClick={save}
              disabled={busy}
              className="rounded-lg bg-accent px-3 py-1.5 font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              Save
            </button>
            <button
              onClick={() => setEditing(false)}
              className="rounded-lg border border-line px-3 py-1.5 transition-colors hover:border-accent"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setEditing(true)}
              className="rounded-lg border border-line px-3 py-1.5 transition-colors hover:border-accent"
            >
              Edit
            </button>
            <button
              onClick={remove}
              disabled={busy}
              className="rounded-lg border border-line px-3 py-1.5 text-red-500 transition-colors hover:border-red-300 disabled:opacity-50"
            >
              Delete
            </button>
          </>
        )}
      </div>
    </article>
  );
}
