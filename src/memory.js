// Remembers what you've already read and looked up, in this browser (localStorage),
// so nothing is generated twice and the site opens where you left off.
//   zidian.words.v1     word explanations, keyed by word (+ when you last opened it)
//   zidian.passages.v1  generated Reader passages, newest first
//   zidian.current.v1   id of the passage you were last reading
//   zidian.dict.v1      Dictionary results, keyed by search
//   zidian.paste.v1     Text tab results, keyed by the pasted text
import { useEffect, useState } from "react";

const K = {
  words: "zidian.words.v1", passages: "zidian.passages.v1", current: "zidian.current.v1",
  dict: "zidian.dict.v1", paste: "zidian.paste.v1",
};
// Recently read keeps the last 10 passages and lists the last 20 words. (Word explanations
// themselves are kept longer, so a word you saw a while ago still opens instantly.)
export const PASSAGE_LIMIT = 10, WORD_LIST_LIMIT = 20;
const LIMIT = { words: 1500, passages: PASSAGE_LIMIT, dict: 200, paste: 15 };

const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
};
// Writes, and if the browser's storage is full, drops the oldest half of the biggest list and retries.
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch {
    try {
      const p = read(K.passages, []); localStorage.setItem(K.passages, JSON.stringify(p.slice(0, Math.ceil(p.length / 2))));
      localStorage.setItem(key, JSON.stringify(value));
    } catch { /* give up quietly: memory is a bonus, never a blocker */ }
  }
  window.dispatchEvent(new Event("zidian-memory"));
};
// Keeps the newest `limit` entries of an { key: {at, ...} } object.
const trim = (obj, limit) => {
  const keys = Object.keys(obj);
  if (keys.length <= limit) return obj;
  keys.sort((a, b) => (obj[b].at || 0) - (obj[a].at || 0));
  return Object.fromEntries(keys.slice(0, limit).map((k) => [k, obj[k]]));
};

/* ── Words ── */
export const getWord = (zh) => read(K.words, {})[zh]?.d || null;
export function putWord(zh, d) {
  const all = read(K.words, {});
  all[zh] = { ...(all[zh] || {}), d, at: Date.now() };
  write(K.words, trim(all, LIMIT.words));
}
// Marks a word as opened by you (not just prefetched), for the "Recently read" list.
export function markOpened(zh, sounds) {
  const all = read(K.words, {});
  all[zh] = { ...(all[zh] || {}), opened: Date.now(), at: Date.now(), ...(sounds ? { sounds } : {}) };
  write(K.words, trim(all, LIMIT.words));
}
export const recentWords = (n = 40) =>
  Object.entries(read(K.words, {})).filter(([, v]) => v.opened)
    .sort((a, b) => b[1].opened - a[1].opened).slice(0, n)
    .map(([zh, v]) => ({ zh, sounds: v.sounds || v.d?.sounds_like || "", meaning: v.d?.definitions?.[0]?.definition || "" }));

/* ── Reader passages ── */
export const listPassages = () => read(K.passages, []);
export const getPassage = (id) => listPassages().find((p) => p.id === id) || null;
export function savePassage(p) {
  const rest = listPassages().filter((x) => x.id !== p.id);
  write(K.passages, [{ ...p, at: Date.now() }, ...rest].slice(0, LIMIT.passages));
  localStorage.setItem(K.current, p.id);
}
export const currentPassage = () => getPassage(localStorage.getItem(K.current));
export const setCurrent = (id) => { localStorage.setItem(K.current, id); };

/* ── Dictionary + Text tab ── */
export const getDict = (q) => read(K.dict, {})[q.trim().toLowerCase()]?.d || null;
export function putDict(q, d) {
  const all = read(K.dict, {}); all[q.trim().toLowerCase()] = { d, at: Date.now() };
  write(K.dict, trim(all, LIMIT.dict));
}
export const getPaste = (text) => read(K.paste, {})[text.trim()]?.d || null;
export function putPaste(text, d) {
  const all = read(K.paste, {}); all[text.trim()] = { d, at: Date.now() };
  write(K.paste, trim(all, LIMIT.paste));
}

export function clearHistory() {
  [K.words, K.passages, K.current, K.dict, K.paste].forEach((k) => localStorage.removeItem(k));
  window.dispatchEvent(new Event("zidian-memory"));
}

// Re-renders when anything is remembered or cleared.
export function useMemoryVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = () => setV((x) => x + 1);
    window.addEventListener("zidian-memory", on);
    return () => window.removeEventListener("zidian-memory", on);
  }, []);
  return v;
}
