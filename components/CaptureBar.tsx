"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { dominantColorFromFile } from "@/lib/color";
import type { ItemAttachment } from "@/lib/types";

const MAX_SIZE = 25 * 1024 * 1024; // 25 MB per file

type Attachment = {
  id: string;
  file: File;
  kind: "image" | "file";
  previewUrl: string | null; // object URL for images, null for other files
};

/**
 * Composer, Claude-chat style. Attach images/files (button, drag-drop, or
 * paste), see them as preview chips, optionally add text, then Send once.
 * Each attachment is saved instantly; AI enrichment runs async afterward.
 */
export default function CaptureBar() {
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function addFiles(files: FileList | File[]) {
    setError(null);
    const next: Attachment[] = [];
    for (const file of Array.from(files)) {
      if (file.size > MAX_SIZE) {
        setError(`${file.name || "File"} is over 25 MB`);
        continue;
      }
      const isImage = file.type.startsWith("image/");
      next.push({
        id: crypto.randomUUID(),
        file,
        kind: isImage ? "image" : "file",
        previewUrl: isImage ? URL.createObjectURL(file) : null,
      });
    }
    if (next.length) setAttachments((prev) => [...prev, ...next]);
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  }

  function clearAttachments() {
    attachments.forEach((a) => a.previewUrl && URL.revokeObjectURL(a.previewUrl));
    setAttachments([]);
  }

  // Upload one file to storage and return its public URL.
  async function uploadFile(file: File, userId: string) {
    const supabase = createClient();
    const ext = file.name?.includes(".")
      ? file.name.split(".").pop()
      : file.type.split("/")[1] || "bin";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from("media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw new Error(upErr.message);

    const {
      data: { publicUrl },
    } = supabase.storage.from("media").getPublicUrl(path);
    return publicUrl;
  }

  // Pull #hashtags out of the text → tag names; return the text without them.
  function parseTags(text: string) {
    const re = /#[\p{L}\p{N}_-]+/gu;
    const names = [...new Set((text.match(re) ?? []).map((t) => t.slice(1)))];
    const content = text.replace(re, " ").replace(/\s+/g, " ").trim();
    return { names, content };
  }

  async function addTags(itemId: string, names: string[]) {
    for (const name of names) {
      await fetch(`/api/items/${itemId}/tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      }).catch(() => {});
    }
  }

  async function createItem(payload: Record<string, unknown>) {
    const res = await fetch("/api/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error ?? "Failed to save");
    }
    return res.json();
  }

  async function send() {
    if (saving) return;
    const raw = value.trim();
    if (!raw && attachments.length === 0) return;

    // #hashtags in the text become tags; the rest is the content.
    const { names, content } = parseTags(raw);
    if (!content && attachments.length === 0) {
      setError("Add some text or a file to save");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      // Pure text, no attachments: a bare URL → link (with OG preview),
      // otherwise a note. Keeps the original capture behaviour.
      if (attachments.length === 0) {
        const isUrl = /^https?:\/\/\S+$/i.test(content);
        const { item } = await createItem(isUrl ? { url: content } : { content });
        if (names.length) await addTags(item.id, names);
        if (isUrl) {
          void enrichLinkPreview(item.id, content).then(() =>
            startTransition(() => router.refresh())
          );
        }
        setValue("");
        clearAttachments();
        startTransition(() => router.refresh());
        return;
      }

      // One or more attachments (+ optional text) → a single combined item.
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");

      // Upload every file, building the attachments array. Grab the dominant
      // color of the first image so the item stays filterable by color.
      const uploaded: ItemAttachment[] = [];
      let cover: { color: string; bucket: string } | null = null;
      for (const att of attachments) {
        const url = await uploadFile(att.file, user.id);
        uploaded.push({
          url,
          kind: att.kind,
          name: att.file.name || (att.kind === "image" ? "Image" : "File"),
          size: att.file.size,
          mime: att.file.type || null,
        });
        if (att.kind === "image" && !cover) {
          const c = await dominantColorFromFile(att.file);
          if (c) cover = { color: c.hex, bucket: c.bucket };
        }
      }

      const firstImage = uploaded.find((u) => u.kind === "image");
      const onlyOne = uploaded.length === 1;
      // Type: text present → note; else image if any image, else file.
      const type = content ? "note" : firstImage ? "image" : "file";

      const { item } = await createItem({
        type,
        content: content || undefined,
        // A single image with no text keeps the full-bleed image card.
        title: content || !onlyOne ? undefined : uploaded[0].name,
        media_url: firstImage?.url ?? uploaded[0].url,
        metadata: {
          // One attachment + no text stays a plain image/file (no array),
          // so existing single-item cards render unchanged.
          ...(onlyOne && !content ? {} : { attachments: uploaded }),
          ...(cover ? { color: cover.color, color_bucket: cover.bucket } : {}),
          ...(onlyOne && uploaded[0].kind === "file"
            ? { mime: uploaded[0].mime, size: uploaded[0].size }
            : {}),
        },
      });
      if (names.length) await addTags(item.id, names);

      setValue("");
      clearAttachments();
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function enrichLinkPreview(itemId: string, url: string) {
    try {
      const ogRes = await fetch("/api/og", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      if (!ogRes.ok) return;
      const og = await ogRes.json();
      if (!og.title && !og.image && !og.description) return;

      await fetch(`/api/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: og.title ?? undefined,
          metadata: {
            description: og.description ?? null,
            image: og.image ?? null,
            siteName: og.siteName ?? null,
          },
        }),
      });
    } catch {
      // Preview is best-effort; the link is already saved.
    } finally {
      await fetch("/api/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      }).catch(() => {});
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends; Shift+Enter adds a newline.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  }

  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    // Pull any files (images, etc.) off the clipboard; let text paste normally.
    const files = Array.from(e.clipboardData.items)
      .filter((it) => it.kind === "file")
      .map((it) => it.getAsFile())
      .filter((f): f is File => !!f);
    if (files.length) {
      e.preventDefault();
      addFiles(files);
    }
  }

  const canSend = (value.trim() || attachments.length > 0) && !saving;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-card border bg-surface transition-colors ${
          dragging ? "border-accent ring-2 ring-accent" : "border-line"
        }`}
      >
        {/* Attachment preview chips */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 p-3 pb-0">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="group relative flex items-center overflow-hidden rounded-lg border border-line bg-page"
              >
                {att.kind === "image" && att.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={att.previewUrl}
                    alt={att.file.name}
                    className="h-16 w-16 object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-40 items-center gap-2 px-3">
                    <FileGlyph />
                    <span className="truncate text-xs text-ink">{att.file.name}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  title="Remove"
                  className="absolute right-1 top-1 rounded-full bg-ink/60 p-0.5 text-surface opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={ref}
          data-capture
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          rows={2}
          placeholder="Paste anything here…"
          className="w-full resize-none bg-transparent px-4 py-3 text-base outline-none placeholder:text-muted"
        />

        {/* Toolbar: attach on the left, send on the right */}
        <div className="flex items-center justify-between px-3 pb-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => imageRef.current?.click()}
              title="Add an image"
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-page hover:text-ink"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-4.5-4.5L7 21" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Attach a file"
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-page hover:text-ink"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {(saving || pending) && <span className="text-xs text-muted">Saving…</span>}
            <button
              type="button"
              onClick={() => void send()}
              disabled={!canSend}
              title="Save"
              className="rounded-lg bg-accent p-2 text-surface transition-opacity hover:opacity-90 disabled:opacity-30"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>
        </div>

        <input
          ref={imageRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <div className="mt-2 flex h-5 items-center justify-between text-xs text-muted">
        <span>
          {error ? (
            <span className="text-red-500">{error}</span>
          ) : (
            "Enter to save · #tags become tags · attach, drop, or paste files"
          )}
        </span>
      </div>
    </div>
  );
}

function FileGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
    </svg>
  );
}
