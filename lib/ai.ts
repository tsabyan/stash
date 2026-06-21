import "server-only";

// Provider-agnostic AI adapter. Feature code calls these neutral functions and
// never knows the provider. Provider is chosen via AI_PROVIDER. Keep every call
// cheap: trim input, small output, temperature 0 (see support-docs/technical-spec.md §9).

type Provider = "openrouter" | "claude" | "gemini";

const PROVIDER = (process.env.AI_PROVIDER ?? "openrouter") as Provider;
const TAGGING_MODEL = process.env.AI_TAGGING_MODEL || "openai/gpt-4o-mini";

const TAG_SYSTEM_PROMPT =
  "You tag saved content for a personal knowledge app. " +
  "Return ONLY a compact JSON array of 3-6 short lowercase topic tags " +
  '(1-2 words each), e.g. ["design","typography"]. No prose, no explanations.';

/** Cap input tokens: only the title + first ~800 chars of cleaned text. */
function trimInput(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 800);
}

function parseTags(raw: string): string[] {
  // Tolerate models that wrap JSON in prose or code fences.
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const arr = JSON.parse(match[0]);
    if (!Array.isArray(arr)) return [];
    return [
      ...new Set(
        arr
          .filter((t): t is string => typeof t === "string")
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 40)
      ),
    ].slice(0, 6);
  } catch {
    return [];
  }
}

/** Generate 3-6 topic tags for a piece of content. Returns [] on any failure. */
export async function generateTags(text: string): Promise<string[]> {
  const input = trimInput(text);
  if (!input) return [];

  try {
    if (PROVIDER === "claude") return parseTags(await callAnthropic(input));
    if (PROVIDER === "gemini") return parseTags(await callGemini(input));
    return parseTags(await callOpenAICompatible(input));
  } catch (e) {
    console.error("generateTags failed:", e);
    return [];
  }
}

/** Summarize longer text (used for articles). Phase 2 keeps it simple. */
export async function summarize(text: string): Promise<string> {
  return text.replace(/\s+/g, " ").trim().slice(0, 280);
}

// Embeddings use a separate, LOCKED provider/model (changing it requires
// re-embedding everything). Default: Gemini text-embedding-004 (768 dims).
const EMBEDDING_PROVIDER = process.env.EMBEDDING_PROVIDER ?? "gemini";
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || "gemini-embedding-001";
const EMBEDDING_DIM = Number(process.env.EMBEDDING_DIM) || 768; // matches schema vector(768)

/** Embed text into a vector. Returns [] on failure (caller skips storing). */
export async function embed(text: string): Promise<number[]> {
  const input = text.replace(/\s+/g, " ").trim().slice(0, 2000);
  if (!input) return [];
  try {
    if (EMBEDDING_PROVIDER === "gemini") return await embedGemini(input);
    if (EMBEDDING_PROVIDER === "openai") return await embedOpenAI(input);
    return await embedGemini(input);
  } catch (e) {
    console.error("embed failed:", e);
    return [];
  }
}

async function embedGemini(input: string): Promise<number[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:embedContent?key=${process.env.EMBEDDING_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${EMBEDDING_MODEL}`,
        content: { parts: [{ text: input }] },
        outputDimensionality: EMBEDDING_DIM,
      }),
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!res.ok) throw new Error(`embed ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.embedding?.values ?? [];
}

async function embedOpenAI(input: string): Promise<number[]> {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.EMBEDDING_API_KEY}`,
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`embed ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.data?.[0]?.embedding ?? [];
}

// ── Provider calls ──────────────────────────────────────────────────────────

/** OpenAI-compatible chat (OpenRouter default; proxies many models). */
async function callOpenAICompatible(input: string): Promise<string> {
  const base =
    PROVIDER === "openrouter"
      ? "https://openrouter.ai/api/v1"
      : process.env.AI_BASE_URL || "https://openrouter.ai/api/v1";

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model: TAGGING_MODEL,
      temperature: 0,
      max_tokens: 60,
      messages: [
        { role: "system", content: TAG_SYSTEM_PROMPT },
        { role: "user", content: input },
      ],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`AI ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

/** Anthropic Messages API (provider 'claude'). Static system prompt is cached. */
async function callAnthropic(input: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.AI_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: TAGGING_MODEL || "claude-3-5-haiku-latest",
      max_tokens: 60,
      temperature: 0,
      system: [
        { type: "text", text: TAG_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
      ],
      messages: [{ role: "user", content: input }],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`AI ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.content?.[0]?.text ?? "";
}

/** Google Gemini generateContent (provider 'gemini'). */
async function callGemini(input: string): Promise<string> {
  const model = TAGGING_MODEL || "gemini-1.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.AI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: TAG_SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 60 },
      }),
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!res.ok) throw new Error(`AI ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}
