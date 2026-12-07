import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { askMaya, getInventoryStatus, type FlatHit } from "@/lib/concierge.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nestora Homes AI — Talk to Maya" },
      { name: "description", content: "A live voice concierge that searches 50 Hyderabad flats with pgvector RAG and Gemini." },
      { property: "og:title", content: "Nestora Homes AI — Talk to Maya" },
      { property: "og:description", content: "Live voice RAG concierge for Nestora Homes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const SAMPLES = [
  "Do you have a 3 BHK flat in Kokapet with a gym?",
  "What's the cheapest ready-to-move 2 BHK?",
  "Show me east-facing flats with a swimming pool.",
  "Any 4 BHK on a high floor in Financial District?",
];

type Turn = { role: "user" | "model"; text: string };
type Timings = { embedMs: number; searchMs: number; llmMs: number };
type CallState = "idle" | "listening" | "thinking" | "speaking";

type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
};

function Index() {
  const status = useQuery({ queryKey: ["inventory"], queryFn: () => getInventoryStatus() });
  const ask = useServerFn(askMaya);
  const [active, setActive] = useState(false);
  const [state, setState] = useState<CallState>("idle");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [interim, setInterim] = useState("");
  const [results, setResults] = useState<FlatHit[]>([]);
  const [timings, setTimings] = useState<Timings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const recRef = useRef<Recognition | null>(null);
  const activeRef = useRef(false);
  const busyRef = useRef(false);
  const turnsRef = useRef<Turn[]>([]);
  turnsRef.current = turns;

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    setSupported(Boolean(w["SpeechRecognition"] ?? w["webkitSpeechRecognition"]));
  }, []);

  const listen = useCallback(() => {
    if (!activeRef.current || busyRef.current) return;
    try { recRef.current?.start(); setState("listening"); } catch { /* already started */ }
  }, []);

  const speak = useCallback((text: string) => new Promise<void>((resolve) => {
    if (!("speechSynthesis" in window)) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const v = speechSynthesis.getVoices().find((x) => /en-(IN|GB)/.test(x.lang) && /female|Google|Veena|Samantha/i.test(x.name))
      ?? speechSynthesis.getVoices().find((x) => x.lang.startsWith("en"));
    if (v) u.voice = v;
    u.rate = 1.02;
    u.onend = () => resolve(); u.onerror = () => resolve();
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }), []);

  const send = useCallback(async (q: string) => {
    if (busyRef.current || !q.trim()) return;
    busyRef.current = true;
    recRef.current?.abort();
    setInterim(""); setError(null); setState("thinking");
    const history = turnsRef.current.slice(-10);
    setTurns((t) => [...t, { role: "user", text: q }]);
    try {
      const res = await ask({ data: { question: q, history } });
      setResults(res.results); setTimings(res.timings);
      setTurns((t) => [...t, { role: "model", text: res.answer }]);
      if (activeRef.current) { setState("speaking"); await speak(res.answer); }
    } catch (e) {
      console.error(e);
      setError("Maya couldn't reach the inventory just now. Please try again.");
    } finally {
      busyRef.current = false;
      if (activeRef.current) listen(); else setState("idle");
    }
  }, [ask, speak, listen]);

  const connect = () => {
    const w = window as unknown as Record<string, new () => Recognition>;
    const Ctor = w["SpeechRecognition"] ?? w["webkitSpeechRecognition"];
    activeRef.current = true; setActive(true); setError(null);
    if (Ctor) {
      const rec = new Ctor();
      rec.lang = "en-IN"; rec.continuous = false; rec.interimResults = true;
      rec.onresult = (e) => {
        let text = ""; let final = false;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i]; if (!r) continue;
          text += r[0]?.transcript ?? ""; if (r.isFinal) final = true;
        }
        if (final) void send(text); else setInterim(text);
      };
      rec.onend = () => { if (activeRef.current && !busyRef.current) setTimeout(listen, 250); };
      rec.onerror = (ev) => { if (ev.error === "not-allowed") { setError("Microphone access was blocked. You can still tap a sample question."); } };
      recRef.current = rec;
    }
    const greeting = "Hi, I'm Maya from Nestora Homes. What kind of home are you looking for?";
    setTurns([{ role: "model", text: greeting }]);
    setState("speaking");
    void speak(greeting).then(listen);
  };

  const hangUp = () => {
    activeRef.current = false; setActive(false);
    recRef.current?.abort(); recRef.current = null;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    setState("idle"); setInterim("");
  };

  useEffect(() => () => { activeRef.current = false; recRef.current?.abort(); }, []);

  const totalMs = timings ? timings.embedMs + timings.searchMs : 0;
  const stateLabel = { idle: "Ready", listening: "Listening…", thinking: "Searching inventory…", speaking: "Maya is speaking" }[state];

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-8">
        <div className="font-serif text-2xl tracking-tight">Nestora <span className="italic text-primary">Homes</span> AI</div>
        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {status.data ? `${status.data.count} flats indexed` : "Indexing inventory…"}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-24">
        <section className="border-t border-foreground/80 pt-10">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.25em] text-primary">
            <span className={`h-2 w-2 rounded-full ${active ? "animate-pulse bg-destructive" : "bg-primary"}`} /> Live call
          </div>
          <div className="mt-4 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <h1 className="font-serif text-6xl leading-[1.02] tracking-tight md:text-7xl">Talk to <em className="text-primary">Maya</em>.</h1>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
                A voice concierge that searches real inventory with vector retrieval, then answers like a sales lead would — in seconds.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                {!active ? (
                  <button onClick={connect} className="rounded-full bg-primary px-8 py-4 text-sm font-medium tracking-wide text-primary-foreground shadow-lg transition hover:opacity-90">
                    Connect a call
                  </button>
                ) : (
                  <button onClick={hangUp} className="rounded-full border border-foreground px-8 py-4 text-sm font-medium tracking-wide transition hover:bg-foreground hover:text-background">
                    End call
                  </button>
                )}
                <span className="text-sm text-muted-foreground">{active ? stateLabel : supported ? "Uses your microphone" : "Voice needs Chrome or Edge — samples still work"}</span>
              </div>
              {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

              <div className="mt-10">
                <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Try asking</div>
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {SAMPLES.map((s) => (
                    <li key={s}>
                      <button onClick={() => void send(s)} disabled={state === "thinking"} className="w-full py-3 text-left font-serif text-lg italic transition hover:text-primary disabled:opacity-50">
                        “{s}”
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex min-h-[420px] flex-col rounded-md border border-border bg-card p-6">
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>Transcript</span><span>{stateLabel}</span>
              </div>
              <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
                {turns.length === 0 && <p className="font-serif text-lg italic text-muted-foreground">Connect a call or tap a question to begin.</p>}
                {turns.map((t, i) => (
                  <div key={i} className={t.role === "user" ? "text-right" : ""}>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{t.role === "user" ? "You" : "Maya"}</div>
                    <p className={t.role === "user" ? "mt-1 text-base" : "mt-1 font-serif text-xl leading-snug"}>{t.text}</p>
                  </div>
                ))}
                {interim && <p className="text-right text-base text-muted-foreground">{interim}…</p>}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-16 rounded-md border border-border bg-card p-6 md:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
            <div>
              <h2 className="font-serif text-3xl tracking-tight">Live Inventory Search</h2>
              <p className="mt-1 text-sm text-muted-foreground">Top matches retrieved for the latest question.</p>
            </div>
            {timings && (
              <div className="text-right font-sans text-xs tabular-nums text-muted-foreground">
                <div className="text-sm font-medium text-foreground">Vector search · pgvector · {(totalMs / 1000).toFixed(2)}s</div>
                <div>embed {timings.embedMs}ms · search {timings.searchMs}ms · answer {(timings.llmMs / 1000).toFixed(1)}s</div>
              </div>
            )}
          </div>
          {results.length === 0 ? (
            <p className="py-10 text-center font-serif text-lg italic text-muted-foreground">Results appear here once Maya hears a question.</p>
          ) : (
            <div className="divide-y divide-border">
              {results.map((r) => (
                <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-4 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.6fr))_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="font-serif text-xl">{r.bhk} BHK · {r.project}</div>
                    <div className="truncate text-xs text-muted-foreground">{r.locality} · {r.status} · {r.amenities.join(", ")}</div>
                  </div>
                  <Metric label="Area" value={`${r.sqft.toLocaleString("en-IN")} sqft`} />
                  <Metric label="Floor / facing" value={`${r.floor} · ${r.facing}`} />
                  <Metric label="Price" value={`₹${(r.price / 1e7).toFixed(2)} Cr`} />
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Similarity</div>
                    <div className="font-sans text-lg font-semibold tabular-nums text-primary">{r.similarity.toFixed(3)}</div>
                    <div className="ml-auto mt-1 h-1 w-20 rounded-full bg-muted">
                      <div className="h-1 rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(1, r.similarity)) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <footer className="mt-10 text-xs text-muted-foreground">Gemini embeddings · Gemini 3.5 Flash-Lite · pgvector · Web Speech API</footer>
      </main>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="hidden md:block">
      <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</div>
      <div className="font-sans text-sm font-medium tabular-nums">{value}</div>
    </div>
  );
}
