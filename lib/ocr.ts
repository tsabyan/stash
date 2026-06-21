import "server-only";

// OCR for images via Tesseract.js — keyless, runs in-process on the server.
// Best-effort: returns "" on any failure so enrichment never breaks.

/** Extract text from an image URL. Returns trimmed text, or "" if none/failed. */
export async function ocrImage(url: string): Promise<string> {
  try {
    // tesseract.js is CommonJS — recognize may live on the default export.
    const mod = await import("tesseract.js");
    const recognize = (mod.recognize ?? mod.default?.recognize) as
      | typeof import("tesseract.js").recognize
      | undefined;
    if (!recognize) throw new Error("tesseract recognize not found");
    const {
      data: { text },
    } = await recognize(url, "eng");
    return text.replace(/\s+/g, " ").trim().slice(0, 5000);
  } catch (e) {
    console.error("ocr failed:", e);
    return "";
  }
}
