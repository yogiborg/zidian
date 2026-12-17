// Word bank: words saved from anywhere in the app. Stored in localStorage.
// Other features (Write, Journey, Chat) read from it via useWordBank().
import { useEffect, useState } from "react";
import { isChinese } from "../shared.js";

const KEY = "zidian.wordbank.v1";
const EVENT = "zidian:wordbank";

/*
  Entry shape:
  {
    zh: "你好",                 // the word (unique key)
    sounds: "nee how",          // English-style pronunciation spelling (never standard pinyin)
    meaning: "hello",
    tones: { "你": 3, "好": 3 },// per-character tone, for tone colours
    source: "reader" | "text" | "dict" | "journey" | "chat",
    savedAt: 1734300000000,
    practice: { count: 0, mistakes: 0, lastAt: null }
  }
*/

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

export function getWords() {
  return read();
}

export function isSaved(zh) {
  return read().some((w) => w.zh === zh);
}

export function saveWord({ zh, sounds = "", meaning = "", tones = {}, source = "" }) {
  if (!zh || ![...zh].some(isChinese)) return;
  const list = read();
  const existing = list.find((w) => w.zh === zh);
  if (existing) {
    // Fill in anything we didn't know when it was first saved.
    existing.sounds ||= sounds;
    existing.meaning ||= meaning;
    existing.tones = { ...tones, ...existing.tones };
  } else {
    list.unshift({
      zh, sounds, meaning, tones, source,
      savedAt: Date.now(),
      practice: { count: 0, mistakes: 0, lastAt: null },
    });
  }
  write(list);
}

export function removeWord(zh) {
  write(read().filter((w) => w.zh !== zh));
}

export function recordPractice(zh, mistakes) {
  const list = read();
  const w = list.find((x) => x.zh === zh);
  if (!w) return;
  w.practice = {
    count: (w.practice?.count || 0) + 1,
    mistakes: (w.practice?.mistakes || 0) + mistakes,
    lastMistakes: mistakes,
    lastAt: Date.now(),
  };
  write(list);
}

// Practice order: words you struggled with last time first, then least practised, then oldest practice.
export function practiceOrder(list) {
  return [...list].sort((a, b) => {
    const am = a.practice?.lastMistakes ?? 0, bm = b.practice?.lastMistakes ?? 0;
    if (am !== bm) return bm - am;
    const ac = a.practice?.count || 0, bc = b.practice?.count || 0;
    if (ac !== bc) return ac - bc;
    return (a.practice?.lastAt || 0) - (b.practice?.lastAt || 0);
  });
}

// React hook: re-renders whenever the word bank changes (in this tab or another browser tab).
export function useWordBank() {
  const [words, setWords] = useState(read);
  useEffect(() => {
    const update = () => setWords(read());
    const onStorage = (e) => { if (e.key === KEY) update(); };
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return words;
}
