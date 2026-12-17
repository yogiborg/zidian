// Step 2 of building the Journey to the West data: break every page down once, at build
// time, so reading in the app never calls the AI.
// Reads scripts/journey-raw.json (from journey-extract.mjs), writes scripts/journey-annotated.json
// (resumable: pages already done are skipped), then run journey-build.mjs.
// Usage: node scripts/journey-annotate.mjs [maxPages]
import fs from "node:fs";

const WORKER = process.env.ZIDIAN_WORKER || "https://zidian.yogiborg.workers.dev";
const MODEL = "claude-opus-5-5";
const CONCURRENCY = 6;
const RAW = new URL("./journey-raw.json", import.meta.url);
const OUT = new URL("./journey-annotated.json", import.meta.url);

const raw = JSON.parse(fs.readFileSync(RAW, "utf8"));
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
const limit = Number(process.argv[2]) || Infinity;
const usage = { input: 0, output: 0, calls: 0 };

const SYSTEM = `You are an expert teacher of classical and vernacular Chinese literature, helping an English-speaking beginner read the ORIGINAL text of 西游记 (Journey to the West). You never change the original text. Output only raw JSON, no markdown.`;

const prompt = (page, chapterTitle, prevText) => `Chapter: ${chapterTitle}
${prevText ? `Previous page (context only): ${prevText}\n` : ""}${page.type === "verse" ? "This page is VERSE (a poem)." : "This page is PROSE."}
ORIGINAL TEXT OF THIS PAGE:
${page.intro ? page.intro + "\n" : ""}${page.type === "verse" ? page.lines.join("\n") : page.text}

Return JSON:
{
 "seg": [[WORD, SOUNDS, GLOSS, TONES], ...],
 "modern": "the same meaning in plain, simple modern Mandarin (easy, HSK 3-4 level), faithful to the original",
 "mseg": [[WORD, SOUNDS, GLOSS, TONES], ...],
 "literal": "word-for-word style English, keeping the original's order where possible",
 "natural": "smooth natural English translation",
 "notes": [{"term": "a word or pattern from the original", "sounds": "SOUNDS", "explain": "1-2 short sentences in English"}]
}
Rules:
- "seg" splits the ORIGINAL TEXT (including any lead-in line) into words in order. Joining every WORD must reproduce the original EXACTLY, character for character, including all punctuation (each punctuation mark is its own item with SOUNDS, GLOSS, TONES all ""). For verse, put "\\n" as its own item between lines.
- "mseg" splits your "modern" sentence the same way.
- SOUNDS is an English-style pronunciation respelling, NOT pinyin: syllables joined by hyphens, e.g. 你好 "nee-how", 图书馆 "too-shoo-gwahn", 水 "shway", 学习 "shweh-shee", 孙悟空 "swun-woo-kong". Use the reading that is correct in this context.
- GLOSS: 1-4 English words for the meaning HERE (names: e.g. "Sun Wukong (name)").
- TONES: one digit per character, 1-4, or 0 for neutral, e.g. 你好 "33" (citation tones, no sandhi).
- notes: 1-4 notes on what makes this page hard: classical function words (之, 乃, 曰, 矣, 也, 焉...), old vocabulary, set phrases, names, places, Buddhist/Daoist terms, poetic imagery. Plain English for a beginner.`;

function check(text, seg) {
  const want = text.replace(/\s+/g, "");
  const got = seg.map((s) => s[0]).join("").replace(/\s+/g, "");
  return want === got;
}

async function call(body) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(WORKER + "/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:5173" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
    const d = JSON.parse(text);
    usage.input += d.usage?.input_tokens || 0; usage.output += d.usage?.output_tokens || 0; usage.calls++;
    if (d.stop_reason === "max_tokens") throw new Error("ran out of tokens");
    const out = (d.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    return JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1));
  }
  throw new Error("too many retries");
}

async function annotate(ch, i) {
  const page = ch.pages[i];
  const original = (page.intro ? page.intro : "") + (page.type === "verse" ? page.lines.join("") : page.text);
  const prev = i > 0 ? (ch.pages[i - 1].text || ch.pages[i - 1].lines.join("")) : "";
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await call({
        model: MODEL, max_tokens: 4000, output_config: { effort: "low" },
        system: SYSTEM, messages: [{ role: "user", content: prompt(page, ch.title, prev) + (attempt ? "\n\nIMPORTANT: last time the joined WORDS did not match the original exactly. Copy every character and punctuation mark exactly." : "") }],
      });
      if (!Array.isArray(r.seg) || !check(original, r.seg)) { lastErr = new Error("segments don't match original"); continue; }
      return r;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

const jobs = [];
for (const ch of raw) ch.pages.forEach((_, i) => { const k = `${ch.n}-${i}`; if (!done[k]) jobs.push([ch, i, k]); });
const todo = jobs.slice(0, limit);
console.log(`${todo.length} pages to annotate (${Object.keys(done).length} already done)`);

let n = 0, failed = [];
async function worker() {
  while (todo.length) {
    const [ch, i, k] = todo.shift();
    try {
      done[k] = await annotate(ch, i);
      fs.writeFileSync(OUT, JSON.stringify(done));
    } catch (e) { failed.push(`${k}: ${e.message}`); }
    if (++n % 10 === 0) console.log(`${n} done… (${usage.output} output tokens so far)`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
const cost = (usage.input * 4 + usage.output * 20) / 1e6;
console.log(`finished: ${usage.calls} calls, ${usage.input} in / ${usage.output} out tokens ≈ $${cost.toFixed(2)}`);
if (failed.length) console.log("FAILED:\n" + failed.join("\n"));
