// Step 1 of building the Journey to the West data:
// fetch the original 《西游记》 chapters from Wikisource (public domain), convert to
// simplified characters with OpenCC, and split into pages of 1–2 sentences.
// Usage: node scripts/journey-extract.mjs 1 2 3   → writes scripts/journey-raw.json
import fs from "node:fs";
import * as OpenCC from "opencc-js";

const toSimp = OpenCC.Converter({ from: "tw", to: "cn" });
const chapters = process.argv.slice(2).map(Number);
if (!chapters.length) chapters.push(1, 2, 3);

const strip = (h) => h.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&nbsp;/g, " ")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim();

async function fetchChapter(n) {
  const page = `西遊記/第${String(n).padStart(3, "0")}回`;
  const url = "https://zh.wikisource.org/w/api.php?" + new URLSearchParams({
    action: "parse", page, prop: "text", format: "json", formatversion: "2",
  });
  const res = await fetch(url, { headers: { "User-Agent": "zidian-study-app/1.0" } });
  const html = (await res.json()).parse.text;
  // Title: from the header table, e.g. 第一回　靈根育孕源流出　心性修持大道生
  const head = strip(html.slice(0, html.indexOf("姊妹计划")));
  const m = head.replace(/\s+/g, " ").match(/西遊記\s*(第\S+?回)\s*(.+?)\s*作者/);
  const title = m ? m[2].trim() : "";
  // Body: everything after the header table, in order: <p> = prose, <dl> = verse.
  const body = html.slice(html.indexOf("</table></div>") + 14, html.indexOf("ws-footer") > 0 ? html.indexOf("ws-footer") : undefined);
  const blocks = [];
  for (const mm of body.matchAll(/<p>([\s\S]*?)<\/p>|<dl>([\s\S]*?)<\/dl>/g)) {
    if (mm[1] != null) {
      const t = strip(mm[1]);
      if (t) blocks.push({ type: "prose", text: toSimp(t) });
    } else {
      const lines = [...mm[2].matchAll(/<dd>([\s\S]*?)<\/dd>/g)].map((d) => toSimp(strip(d[1]))).filter(Boolean);
      if (lines.length) blocks.push({ type: "verse", lines });
    }
  }
  // Drop the trailing "畢竟…且聽下回分解" is part of the text — keep it. Drop empty navigation leftovers.
  return { n, title: toSimp(title), blocks };
}

// Split prose into sentences ending in 。！？ (keeping closing quotes with them).
// Inside a quotation 「…」 we only split if the quote is getting long.
function sentences(text) {
  const out = [];
  let cur = "", depth = 0;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    cur += c;
    if ("「『“".includes(c)) depth++;
    if ("」』”".includes(c)) depth = Math.max(0, depth - 1);
    if ("。！？".includes(c) && (depth === 0 || [...cur].length > 90)) {
      while (i + 1 < chars.length && "」』”’".includes(chars[i + 1])) { cur += chars[++i]; depth = Math.max(0, depth - 1); }
      out.push(cur.trim()); cur = "";
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const MAX = 70; // characters per page, roughly

// Break a very long sentence at a comma/semicolon so no page is a wall of text.
function breakLong(s, limit = 110) {
  const out = [];
  let rest = [...s];
  while (rest.length > limit) {
    let cut = -1;
    for (let i = Math.min(rest.length - 20, 85); i > 30; i--) if ("，；：".includes(rest[i])) { cut = i; break; }
    if (cut < 0) break;
    out.push(rest.slice(0, cut + 1).join("")); rest = rest.slice(cut + 1);
  }
  out.push(rest.join(""));
  return out;
}
function paginate(ch) {
  const pages = [];
  for (const b of ch.blocks) {
    if (b.type === "verse") {
      // Verse: up to 4 lines (or ~MAX chars) per page.
      let cur = [];
      for (const l of b.lines.flatMap((x) => [...x].length > 60 ? sentences(x).flatMap((y) => breakLong(y, 60)) : [x])) {
        if (cur.length && (cur.length >= 4 || [...cur.join("")].length + [...l].length > MAX + 20)) { pages.push({ type: "verse", lines: cur }); cur = []; }
        cur.push(l);
      }
      if (cur.length) pages.push({ type: "verse", lines: cur });
    } else {
      let cur = [];
      for (const s of sentences(b.text).flatMap((x) => breakLong(x))) {
        const len = [...cur.join("")].length;
        if (cur.length && (cur.length >= 2 || len + [...s].length > MAX)) { pages.push({ type: "prose", text: cur.join("") }); cur = []; }
        cur.push(s);
      }
      if (cur.length) pages.push({ type: "prose", text: cur.join(""), paraEnd: true });
    }
  }
  // A short lead-in like 诗曰： or 有诗为证，诗曰： belongs with the verse after it.
  const merged = [];
  for (const p of pages) {
    const prev = merged[merged.length - 1];
    if (p.type === "verse" && prev?.type === "prose" && [...prev.text].length <= 16 && /[：:]$/.test(prev.text)) {
      merged.pop(); p.intro = prev.text;
    }
    merged.push(p);
  }
  return merged;
}

const out = [];
for (const n of chapters) {
  const ch = await fetchChapter(n);
  const pages = paginate(ch);
  const chars = pages.reduce((a, p) => a + [...(p.text || p.lines.join(""))].length, 0);
  console.log(`chapter ${n}: ${ch.title} — ${pages.length} pages, ${chars} characters`);
  out.push({ n, title: ch.title, pages });
}
fs.writeFileSync(new URL("./journey-raw.json", import.meta.url), JSON.stringify(out, null, 1));
