// Client-side dominant-color extraction for uploaded images. Downscales to a
// single pixel via canvas to get the average color, then buckets it by hue so
// the grid can be filtered by color without any AI/embedding cost.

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

/** Compute the average/dominant color of an image File. Returns null on failure. */
export async function dominantColorFromFile(
  file: File
): Promise<DominantColor | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    bitmap.close();
    return { hex: toHex(r, g, b), bucket: bucketOf(r, g, b) };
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
