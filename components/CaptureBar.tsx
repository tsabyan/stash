"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { dominantColorFromFile } from "@/lib/color";

/**
 * One prominent input. "Paste anything here." Saves instantly, then refreshes
 * the grid. AI enrichment (tags, link preview) happens async afterward.
 */
export default function CaptureBar() {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function save() {
    const text = value.trim();
    if (!text || saving) return;

    setSaving(true);
    setError(null);

    // A bare URL becomes a link; everything else is a note.
    const isUrl = /^https?:\/\/\S+$/i.test(text);
    const payload = isUrl ? { url: text } : { content: text };

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to save");
      }
      setValue("");
      // Item is saved and shown immediately. For links, fetch the Open Graph
      // preview and patch it in afterward — capture is never blocked by it.
      if (isUrl) {
        const { item } = await res.json();
        void enrichLinkPreview(item.id, text).then(() =>
          startTransition(() => router.refresh())
        );
      }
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
      // Enrich now that any OG title/description is in place.
      await fetch("/api/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
      }).catch(() => {});
    }
  }

  async function uploadImage(file: File) {
    if (saving) return;
    if (!file.type.startsWith("image/")) {
      setError("Only image files are supported");
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");

      // Pasted images often have no filename — derive extension from the type.
      const ext = file.name?.includes(".")
        ? file.name.split(".").pop()
        : file.type.split("/")[1] || "png";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from("media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) throw new Error(upErr.message);

      const {
        data: { publicUrl },
      } = supabase.storage.from("media").getPublicUrl(path);

      // Extract the dominant color so the image is filterable by color.
      const color = await dominantColorFromFile(file);

      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "image",
          media_url: publicUrl,
          title: file.name || "Pasted image",
          metadata: color
            ? { color: color.hex, color_bucket: color.bucket }
            : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Failed to save");
      }
      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setSaving(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Enter saves; Shift+Enter adds a newline.
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void save();
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadImage(file);
  }

  function onPaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    // If the clipboard holds an image, upload it instead of pasting text.
    const item = Array.from(e.clipboardData.items).find((it) =>
      it.type.startsWith("image/")
    );
    const file = item?.getAsFile();
    if (file) {
      e.preventDefault();
      void uploadImage(file);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`relative rounded-card transition-colors ${
          dragging ? "ring-2 ring-accent" : ""
        }`}
      >
        <textarea
          ref={ref}
          data-capture
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          rows={2}
          placeholder="Paste anything here…"
          className="w-full resize-none rounded-card border border-line bg-surface px-4 py-3 pr-12 text-base outline-none transition-colors placeholder:text-muted focus:border-accent"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title="Upload an image"
          className="absolute right-3 top-3 rounded-md p-1 text-muted transition-colors hover:text-ink"
        >
          {/* image glyph */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-4.5-4.5L7 21" />
          </svg>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadImage(file);
            e.target.value = "";
          }}
        />
      </div>
      <div className="mt-2 flex h-5 items-center justify-between text-xs text-muted">
        <span>{error ? <span className="text-red-500">{error}</span> : "Enter to save · drop, pick, or paste an image"}</span>
        {(saving || pending) && <span>Saving…</span>}
      </div>
    </div>
  );
}
