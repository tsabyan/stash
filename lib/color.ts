// Client-side dominant-color extraction for uploaded images. Samples a
// downscaled grid via canvas and picks the most prominent vibrant hue bucket,
// so the grid can be filtered by color without any AI/embedding cost.

export type ColorBucket =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "cyan"
  | "blue"
  | "purple"
  | "pink"
  | "neutral";

export interface DominantColor {
  hex: string;
  bucket: ColorBucket;
}

function toHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

function bucketOf(r: number, g: number, b: number): ColorBucket {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  // Low chroma/saturation or near-black/white → neutral. The chroma (d) guard
  // catches near-white/near-black, where the saturation formula is unstable.
  if (d < 0.1 || s < 0.15 || l < 0.1 || l > 0.9) return "neutral";

  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h = (h * 60 + 360) % 360;

  if (h < 15 || h >= 345) return "red";
  if (h < 45) return "orange";
  if (h < 70) return "yellow";
  if (h < 165) return "green";
  if (h < 195) return "cyan";
  if (h < 255) return "blue";
  if (h < 290) return "purple";
  if (h < 345) return "pink";
  return "neutral";
}

function saturation(r: number, g: number, b: number): number {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  return d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
}

/**
 * Compute the dominant color of an image File. Samples a downscaled grid and
 * picks the most prominent *vibrant* hue bucket — colorful pixels weigh more
 * than gray ones — so an orange banner isn't averaged into muddy neutral.
 * Returns neutral only when the image is genuinely grayscale.
 */
export async function dominantColorFromFile(
  file: File
): Promise<DominantColor | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const S = 32;
    const canvas = document.createElement("canvas");
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, S, S);
    const { data } = ctx.getImageData(0, 0, S, S);
    bitmap.close();

    const weight: Record<string, number> = {};
    const sum: Record<string, [number, number, number]> = {};

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue; // skip transparent
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const bucket = bucketOf(r, g, b);
      if (bucket === "neutral") continue; // gray pixels don't vote for a hue
      const w = saturation(r, g, b); // vibrant pixels count more
      weight[bucket] = (weight[bucket] ?? 0) + w;
      const s = sum[bucket] ?? [0, 0, 0];
      sum[bucket] = [s[0] + r * w, s[1] + g * w, s[2] + b * w];
    }

    let best: ColorBucket | null = null;
    let bestW = 0;
    for (const [bk, w] of Object.entries(weight)) {
      if (w > bestW) { bestW = w; best = bk as ColorBucket; }
    }

    const totalPixels = data.length / 4 || 1;
    // Require a meaningful share of vibrant pixels, else it's truly neutral.
    if (best && bestW >= totalPixels * 0.04) {
      const [r, g, b] = sum[best];
      return {
        hex: toHex(Math.round(r / bestW), Math.round(g / bestW), Math.round(b / bestW)),
        bucket: best,
      };
    }

    // Grayscale fallback: average the whole image for a representative gray.
    let ar = 0, ag = 0, ab = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      ar += data[i]; ag += data[i + 1]; ab += data[i + 2]; n++;
    }
    n = n || 1;
    return {
      hex: toHex(Math.round(ar / n), Math.round(ag / n), Math.round(ab / n)),
      bucket: "neutral",
    };
  } catch {
    return null;
  }
}

/** Display swatches for the color filter. */
export const COLOR_SWATCHES: { bucket: ColorBucket; hex: string }[] = [
  { bucket: "red", hex: "#e2483d" },
  { bucket: "orange", hex: "#e8853a" },
  { bucket: "yellow", hex: "#e6c533" },
  { bucket: "green", hex: "#4fa35b" },
  { bucket: "cyan", hex: "#3bb6b1" },
  { bucket: "blue", hex: "#3b74e8" },
  { bucket: "purple", hex: "#8b5cd6" },
  { bucket: "pink", hex: "#d65c9f" },
  { bucket: "neutral", hex: "#8a8a8a" },
];
