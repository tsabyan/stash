// Lightweight Open Graph parser. Fetches a page and pulls title/description/
// image/site name from <meta> + <title>. No external dependency.

export interface OgData {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
}

const META_RE = /<meta\b[^>]*>/gi;
const TITLE_RE = /<title[^>]*>([^<]*)<\/title>/i;

function attr(tag: string, name: string): string | null {
  const re = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i");
  const m = tag.match(re);
  return m ? (m[2] ?? m[3] ?? null) : null;
}

function decode(s: string | null): string | null {
  if (!s) return s;
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

/** Fetch a URL and extract Open Graph metadata. Returns nulls on failure. */
export async function fetchOpenGraph(url: string): Promise<OgData> {
  const empty: OgData = { title: null, description: null, image: null, siteName: null };

  let html: string;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; mymindbot/1.0)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return empty;
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) return empty;
    html = (await res.text()).slice(0, 500_000); // cap to head-ish size
  } catch {
    return empty;
  }

  const props: Record<string, string> = {};
  for (const tag of html.match(META_RE) ?? []) {
    const key = attr(tag, "property") ?? attr(tag, "name");
    const content = attr(tag, "content");
    if (key && content && !(key in props)) props[key.toLowerCase()] = content;
  }

  const titleTag = html.match(TITLE_RE)?.[1] ?? null;

  return {
    title: decode(props["og:title"] ?? props["twitter:title"] ?? titleTag),
    description: decode(props["og:description"] ?? props["twitter:description"] ?? props["description"]),
    image: decode(props["og:image"] ?? props["twitter:image"] ?? null),
    siteName: decode(props["og:site_name"] ?? null),
  };
}
