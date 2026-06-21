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

// Providers that bot-block or bury OG tags far down the page, but expose a
// reliable oEmbed endpoint with a title + thumbnail.
function oembedEndpoint(url: string): string | null {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  const enc = encodeURIComponent(url);
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
    return `https://www.youtube.com/oembed?format=json&url=${enc}`;
  }
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    return `https://www.tiktok.com/oembed?url=${enc}`;
  }
  if (host === "vimeo.com") {
    return `https://vimeo.com/api/oembed.json?url=${enc}`;
  }
  return null;
}

async function fetchOEmbed(url: string): Promise<Partial<OgData> | null> {
  const endpoint = oembedEndpoint(url);
  if (!endpoint) return null;
  try {
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title?: string;
      thumbnail_url?: string;
      provider_name?: string;
    };
    return {
      title: decode(data.title ?? null),
      image: decode(data.thumbnail_url ?? null),
      siteName: decode(data.provider_name ?? null),
    };
  } catch {
    return null;
  }
}

/** Fetch a URL and extract Open Graph metadata. Returns nulls on failure. */
export async function fetchOpenGraph(url: string): Promise<OgData> {
  const empty: OgData = { title: null, description: null, image: null, siteName: null };

  // oEmbed first for known providers (YouTube/TikTok/Vimeo): reliable and
  // avoids downloading huge pages where the OG tags are bot-blocked or buried.
  const oembed = await fetchOEmbed(url);
  if (oembed?.image) {
    return {
      title: oembed.title ?? null,
      description: null,
      image: oembed.image,
      siteName: oembed.siteName ?? null,
    };
  }

  let html: string;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; mymindbot/1.0)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return empty;
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) return empty;
    html = (await res.text()).slice(0, 1_500_000); // some sites bury OG tags deep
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
    image: decode(props["og:image"] ?? props["twitter:image"] ?? oembed?.image ?? null),
    siteName: decode(props["og:site_name"] ?? oembed?.siteName ?? null),
  };
}
