// Remembers what you've read and looked up, in this browser, so nothing is generated twice.
//
// Two layers:
//  • Archive (IndexedDB "zidian"): everything ever loaded — passages, word explanations,
//    Dictionary and Text results. No limit; it's just text, so thousands of entries is fine.
//    Look up "christmas" again a year later and the saved passage opens with no AI call.
//  • Recently read (localStorage): a short list for the Reader — last 10 passages, last 20 words.
import { useEffect, useState } from "react";

export const PASSAGE_LIMIT = 10, WORD_LIST_LIMIT = 20;
const RECENT = { passages: "zidian.recent.passages.v1", words: "zidian.recent.words.v1" };
const STORES = ["words", "passages", "dict", "paste"];

/* ── Archive (IndexedDB) ─────────────────────────────────────────── */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    try {
      const req = indexedDB.open("zidian", 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbp;
}
async function aGet(store, key) {
  const d = await db(); if (!d) return null;
  return new Promise((res) => {
    try { const r = d.transaction(store).objectStore(store).get(key); r.onsuccess = () => res(r.result ?? null); r.onerror = () => res(null); }
    catch { res(null); }
  });
}
async function aPut(store, key, value) {
  const d = await db(); if (!d) return;
  return new Promise((res) => {
    try { const tx = d.transaction(store, "readwrite"); tx.objectStore(store).put(value, key); tx.oncomplete = tx.onerror = () => res(); }
    catch { res(); }
  });
}
const norm = (s) => (s || "").trim().toLowerCase();

/* ── Recently read lists (localStorage) ──────────────────────────── */
const readList = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const writeList = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  window.dispatchEvent(new Event("zidian-memory"));
};

/* ── Words ── */
export const getWord = (zh) => aGet("words", zh);
export const putWord = (zh, d) => aPut("words", zh, d);
export function markOpened(zh, sounds) {
  const rest = readList(RECENT.words).filter((w) => w.zh !== zh);
  writeList(RECENT.words, [{ zh, sounds: sounds || "" }, ...rest].slice(0, WORD_LIST_LIMIT));
}
export const recentWords = () => readList(RECENT.words);

/* ── Reader passages ── */
// Full passage goes to the archive (by id, and by topic so the same topic is reused);
// a small summary goes to the Recently read list.
export async function savePassage(p) {
  await aPut("passages", p.id, p);
  if (p.topic) await aPut("passages", "topic:" + norm(p.topic), p.id);
  const s = p.sections?.[0] || {};
  const rest = readList(RECENT.passages).filter((x) => x.id !== p.id);
  writeList(RECENT.passages, [{ id: p.id, topic: p.topic, title_zh: s.title_zh, title_en: s.title_en }, ...rest].slice(0, PASSAGE_LIMIT));
}
export const getPassage = (id) => aGet("passages", id);
export async function findPassageByTopic(topic) {
  const id = await aGet("passages", "topic:" + norm(topic));
  return id ? aGet("passages", id) : null;
}
export const listPassages = () => readList(RECENT.passages);

/* ── Dictionary + Text tab ── */
export const getDict = (q) => aGet("dict", norm(q));
export const putDict = (q, d) => aPut("dict", norm(q), d);
export const getPaste = (text) => aGet("paste", text.trim());
export const putPaste = (text, d) => aPut("paste", text.trim(), d);

// Clears the Recently read list. Saved content stays, so nothing has to be generated again.
export function clearRecent() {
  writeList(RECENT.passages, []); writeList(RECENT.words, []);
}

// One-time move of anything saved by the earlier version (localStorage) into the archive.
(async function migrate() {
  try {
    const old = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
    const words = old("zidian.words.v1"), passages = old("zidian.passages.v1"), dict = old("zidian.dict.v1"), paste = old("zidian.paste.v1");
    if (!words && !passages && !dict && !paste) return;
    for (const [zh, v] of Object.entries(words || {})) if (v?.d) await putWord(zh, v.d);
    for (const p of [...(passages || [])].reverse()) if (p?.id && p.sections) await savePassage(p);
    for (const [q, v] of Object.entries(dict || {})) if (v?.d) await aPut("dict", q, v.d);
    for (const [q, v] of Object.entries(paste || {})) if (v?.d) await aPut("paste", q, v.d);
    ["zidian.words.v1", "zidian.passages.v1", "zidian.dict.v1", "zidian.paste.v1", "zidian.current.v1"].forEach((k) => localStorage.removeItem(k));
  } catch {}
})();

// Re-renders when the Recently read lists change.
export function useMemoryVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = () => setV((x) => x + 1);
    window.addEventListener("zidian-memory", on);
    return () => window.removeEventListener("zidian-memory", on);
  }, []);
  return v;
}
