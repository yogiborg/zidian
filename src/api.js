// Claude API helpers (all requests go through the proxy Worker).
// Set VITE_API_URL in your .env file to your Cloudflare Worker URL
const API_URL = import.meta.env.VITE_API_URL || "https://api.anthropic.com";
// Claude model + effort used for every request. Change it here only.
// (claude-sonnet-4-20250514 was retired 2026-06-15, which broke the site.)
const MODEL = "claude-opus-5-5";
const EFFORT = "low"; // low = fastest; raise to "medium"/"high" for harder tasks

/* ── API helpers ──────────────────────────────────────────────────── */
export async function callAPI(userMsg, systemMsg, maxTokens = 2000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(`${API_URL}/v1/messages`, {
      method:"POST", signal:controller.signal,
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        model:MODEL, max_tokens:maxTokens, output_config:{effort:EFFORT},
        system:systemMsg, messages:[{role:"user",content:userMsg}],
      }),
    });
    clearTimeout(timeout);
    const body = await res.text();
    if (!res.ok) throw new Error("HTTP " + res.status + ": " + body.slice(0,120));
    const d = JSON.parse(body);
    if (d.error) throw new Error("API: " + d.error.message);
    const raw = (d.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
    const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
    if (s === -1 || e === -1) throw new Error("No JSON found. Got: " + raw.slice(0,120));
    return JSON.parse(raw.slice(s, e+1));
  } catch(err) {
    clearTimeout(timeout);
    if (err.name === "AbortError") throw new Error("Request timed out");
    throw err;
  }
}

export async function callAPIText(userMsg, systemMsg, maxTokens = 1000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(`${API_URL}/v1/messages`, {
      method:"POST", signal:controller.signal,
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        model:MODEL, max_tokens:maxTokens, output_config:{effort:EFFORT},
        system:systemMsg, messages:[{role:"user",content:userMsg}],
      }),
    });
    clearTimeout(timeout);
    const body = await res.text();
    if (!res.ok) throw new Error("HTTP " + res.status);
    const d = JSON.parse(body);
    if (d.error) throw new Error("API: " + d.error.message);
    return (d.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
  } catch(err) {
    clearTimeout(timeout);
    if (err.name === "AbortError") throw new Error("Request timed out");
    throw err;
  }
}

/* Detailed explanation of one word (used by the side panel). */
export const fetchWordDetail = (zh) => callAPI(
  `Explain the Chinese word/character "${zh}". Return ONLY raw JSON: {sounds_like: "phonetic respelling like 'nee-how' for 你好 — ONLY the syllables, no extra explanation", pronunciation_note: "only include this field if there is something genuinely tricky about pronouncing this word that the syllables alone don't convey, otherwise omit entirely", era: "1-2 sentences on the origin always including year in parens, e.g. Originated in Classical Chinese oracle bone script (~1200 BC) or Modern coinage adopted from Japanese (~1900s)", definitions: [{part_of_speech: "noun/verb/adj/etc", definition: "clear English definition"}], etymology: "2-3 sentences on origin and visual logic", components: [{part, sounds_like: "phonetic respelling", meaning}], compounds: [{word, sounds_like: "phonetic respelling", meaning}], example: {zh, sounds_like: "phonetic respelling of full sentence", en}, stroke_count: number}`,
  "Chinese linguistics expert. Return only raw JSON, no markdown."
);
