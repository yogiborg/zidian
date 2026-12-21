// Claude API helpers (all requests go through the proxy Worker).
// Set VITE_API_URL in your .env file to your Cloudflare Worker URL
const API_URL = import.meta.env.VITE_API_URL || "https://api.anthropic.com";
// Claude model + effort used for every request. Change it here only.
// (claude-sonnet-4-20250514 was retired 2026-06-15, which broke the site.)
const MODEL = "claude-opus-5-5";
const EFFORT = "low"; // low = fastest; raise to "medium"/"high" for harder tasks

/* ── API helpers ──────────────────────────────────────────────────── */
// One request to Claude through the Worker. Retries once on a hiccup (network error,
// rate limit, server error or an occasional bad response), and turns failures into
// plain-English messages.
const friendly = (status, msg) =>
  status === 429 ? "Too many requests right now — wait a few seconds and try again."
  : status === 403 ? "This site isn't allowed to use the AI helper."
  : status >= 500 ? "The AI service is having trouble — try again in a moment."
  : "Something went wrong — please try again." + (msg ? ` (${msg})` : "");

async function request(userMsg, systemMsg, maxTokens) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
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
      let d = null; try { d = JSON.parse(body); } catch {}
      if (!res.ok || d?.error) {
        lastErr = new Error(friendly(res.status, d?.error?.message?.slice(0, 120)));
        if (res.status === 403) throw lastErr;
        await new Promise(r => setTimeout(r, 800));
        continue;
      }
      return (d?.content||[]).filter(b=>b.type==="text").map(b=>b.text).join("");
    } catch(err) {
      clearTimeout(timeout);
      if (err === lastErr) throw err;
      lastErr = err.name === "AbortError" ? new Error("That took too long — please try again.") : new Error(friendly(0, err.message));
    }
  }
  throw lastErr;
}

// Returns the JSON object in Claude's reply.
export async function callAPI(userMsg, systemMsg, maxTokens = 2000) {
  const raw = await request(userMsg, systemMsg, maxTokens);
  const s = raw.indexOf("{"), e = raw.lastIndexOf("}");
  if (s === -1 || e === -1) throw new Error("Something went wrong — please try again.");
  return JSON.parse(raw.slice(s, e+1));
}

// Returns Claude's reply as plain text.
export async function callAPIText(userMsg, systemMsg, maxTokens = 1000) {
  return request(userMsg, systemMsg, maxTokens);
}

/* Detailed explanation of one word (used by the side panel). */
export const fetchWordDetail = (zh) => callAPI(
  `Explain the Chinese word/character "${zh}". Return ONLY raw JSON: {sounds_like: "phonetic respelling like 'nee-how' for 你好 — ONLY the syllables, no extra explanation", pronunciation_note: "only include this field if there is something genuinely tricky about pronouncing this word that the syllables alone don't convey, otherwise omit entirely", era: "1-2 sentences on the origin always including year in parens, e.g. Originated in Classical Chinese oracle bone script (~1200 BC) or Modern coinage adopted from Japanese (~1900s)", definitions: [{part_of_speech: "noun/verb/adj/etc", definition: "clear English definition"}], etymology: "2-3 sentences on origin and visual logic", components: [{part, sounds_like: "phonetic respelling", meaning}], compounds: [{word, sounds_like: "phonetic respelling", meaning}], example: {zh, sounds_like: "phonetic respelling of full sentence", en}, stroke_count: number}`,
  "Chinese linguistics expert writing for an English-speaking beginner. Return only raw JSON, no markdown. Never write pinyin or tone-marked romanization (like shèng or zhōng) anywhere: whenever you show how something sounds, use the same English-style respelling as sounds_like, and describe tones in words (high and flat, rising, dipping, falling)."
);
