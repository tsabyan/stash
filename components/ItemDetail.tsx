"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ItemWithTags, Tag } from "@/lib/types";
import { getAttachments } from "@/lib/attachments";

/** Calm detail view. Edit/delete actions stay quiet until used. */
export default function ItemDetail({ item }: { item: ItemWithTags }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title ?? "");
  const [content, setContent] = useState(item.content ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  // Links show their OG preview image; everything else shows its attachments.
  const linkImage =
    item.type === "link" && typeof item.metadata?.image === "string"
      ? item.metadata.image
      : null;
  const attachments = getAttachments(item);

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

      {linkImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={linkImage}
          alt={item.title ?? ""}
          className="mb-6 w-full rounded-card object-cover"
        />
      )}

      {attachments.length > 0 && (
        <div className="mb-6 space-y-4">
          {attachments.map((a, i) =>
            a.kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={a.url}
                alt={a.name}
                className="w-full rounded-card object-cover"
              />
            ) : (
              <a
                key={i}
                href={a.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 transition-colors hover:border-accent"
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                </svg>
                <span className="min-w-0 truncate font-medium">{a.name}</span>
              </a>
            )
          )}
        </div>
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

      <TagEditor itemId={item.id} initial={item.tags} />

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

/** Manual tag editor: shows current tags, add from existing or create new. */
function TagEditor({ itemId, initial }: { itemId: string; initial: Tag[] }) {
  const [tags, setTags] = useState<Tag[]>(initial);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  // Load the user's tags once, for autocomplete.
  useEffect(() => {
    fetch("/api/tags")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.tags) setSuggestions(d.tags.map((t: { name: string }) => t.name));
      })
      .catch(() => {});
  }, []);

  async function add(name: string) {
    const clean = name.trim();
    if (!clean || busy) return;
    // Already on this item? skip.
    if (tags.some((t) => t.name.toLowerCase() === clean.toLowerCase())) {
      setInput("");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/items/${itemId}/tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      if (res.ok) {
        const { tag } = await res.json();
        setTags((prev) => [...prev, tag]);
        setSuggestions((prev) =>
          prev.includes(tag.name) ? prev : [...prev, tag.name]
        );
        setInput("");
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(tagId: string) {
    setTags((prev) => prev.filter((t) => t.id !== tagId));
    await fetch(`/api/items/${itemId}/tags`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagId }),
    }).catch(() => {});
  }

  const available = suggestions.filter(
    (s) => !tags.some((t) => t.name.toLowerCase() === s.toLowerCase())
  );

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((t) => (
          <span
            key={t.id}
            className="group inline-flex items-center gap-1 rounded-full bg-page px-2 py-0.5 text-xs text-muted"
          >
            {t.name}
            <button
              type="button"
              onClick={() => remove(t.id)}
              title="Remove tag"
              className="text-muted/60 transition-colors hover:text-red-500"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void add(input);
        }}
        className="mt-2 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          list="tag-suggestions"
          placeholder="Add a tag…"
          className="w-44 rounded-lg border border-line bg-surface px-2.5 py-1 text-xs outline-none focus:border-accent"
        />
        <datalist id="tag-suggestions">
          {available.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="rounded-lg border border-line px-2.5 py-1 text-xs transition-colors hover:border-accent disabled:opacity-40"
        >
          Add
        </button>
      </form>
    </div>
  );
}
