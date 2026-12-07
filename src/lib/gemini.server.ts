const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
// text-embedding-004 is retired by Google; gemini-embedding-001 at 768 dims is its drop-in successor.
const EMBED_MODEL = "gemini-embedding-001";
// gemini-2.5-flash is closed to new API keys; gemini-3.5-flash-lite is Google's replacement and answers fast enough for live voice.
const CHAT_MODEL = "gemini-3.5-flash-lite";

function key() {
  const k = process.env["GEMINI_API_KEY"];
  if (!k) throw new Error("GEMINI_API_KEY missing");
  return k;
}

export async function embedMany(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY") {
  const res = await fetch(`${BASE}/${EMBED_MODEL}:batchEmbedContents?key=${key()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: texts.map((t) => ({
        model: `models/${EMBED_MODEL}`,
        content: { parts: [{ text: t }] },
        taskType,
        outputDimensionality: 768,
      })),
    }),
  });
  if (!res.ok) throw new Error(`Embedding failed ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { embeddings: { values: number[] }[] };
  return json.embeddings.map((e) => normalize(e.values));
}

function normalize(v: number[]) {
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / n);
}

export async function generate(system: string, contents: { role: "user" | "model"; text: string }[]) {
  const res = await fetch(`${BASE}/${CHAT_MODEL}:generateContent?key=${key()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: contents.map((c) => ({ role: c.role, parts: [{ text: c.text }] })),
      generationConfig: { temperature: 0.5, maxOutputTokens: 800, thinkingConfig: { thinkingLevel: "minimal" } },
    }),
  });
  if (!res.ok) throw new Error(`Generation failed ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim() ?? "";
}
