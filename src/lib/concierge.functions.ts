import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type FlatHit = {
  id: string; project: string; locality: string; status: string; sqft: number; bhk: number;
  floor: number; facing: string; price: number; amenities: string[]; similarity: number;
};

async function ensureSeeded() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count } = await supabaseAdmin.from("flats").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return count ?? 0;
  const { buildFlats } = await import("./flats.server");
  const { embedMany } = await import("./gemini.server");
  const flats = buildFlats();
  const vectors = await embedMany(flats.map((f) => f.content), "RETRIEVAL_DOCUMENT");
  const rows = flats.map((f, i) => ({ ...f, embedding: JSON.stringify(vectors[i] ?? []) }));
  const { error } = await supabaseAdmin.from("flats").insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

export const getInventoryStatus = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return { count: await ensureSeeded(), error: null as string | null };
  } catch (e) {
    console.error(e);
    return { count: 0, error: "Inventory could not be prepared" };
  }
});

const askSchema = z.object({
  question: z.string().min(1).max(500),
  history: z.array(z.object({ role: z.enum(["user", "model"]), text: z.string().max(2000) })).max(12),
});

export const askMaya = createServerFn({ method: "POST" })
  .inputValidator((d) => askSchema.parse(d))
  .handler(async ({ data }) => {
    const { embedMany, generate } = await import("./gemini.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await ensureSeeded();
    const t0 = Date.now();
    const [vec] = await embedMany([data.question], "RETRIEVAL_QUERY");
    const t1 = Date.now();
    const { data: hits, error } = await supabaseAdmin.rpc("match_flats", {
      query_embedding: JSON.stringify(vec ?? []),
      match_count: 5,
    });
    const t2 = Date.now();
    if (error) throw new Error(error.message);
    const results = (hits ?? []) as FlatHit[];
    const context = results
      .map((h, i) => `[${i + 1}] ${h.bhk} BHK, ${h.project} (${h.locality}), ${h.sqft} sqft, floor ${h.floor}, ${h.facing} facing, ${h.status}, ₹${(h.price / 1e7).toFixed(2)} Cr, amenities: ${h.amenities.join(", ")}`)
      .join("\n");
    const system = `You are Maya, the warm, concise voice concierge for Nestora Homes in Hyderabad. You are speaking on a phone call, so answer in 2-4 short spoken sentences, no markdown, no lists. Only recommend flats from the retrieved inventory below; if none truly match, say so and offer the closest option. Say prices like "1.85 crore". End with one helpful follow-up question.\n\nRetrieved inventory:\n${context}`;
    const answer = await generate(system, [...data.history, { role: "user", text: data.question }]);
    const t3 = Date.now();
    return { answer, results, timings: { embedMs: t1 - t0, searchMs: t2 - t1, llmMs: t3 - t2 } };
  });
