// Shared theme + helpers used by App.jsx and the feature tabs in src/features/.
import { createContext, useContext } from "react";

/* ── Tone colours (theme-aware: call TC(isDark)) ──────────────────── */
export const TC_DARK  = { 1:"#ec134d", 2:"#2adfe8", 3:"#3dd68c", 4:"#6b8af5", 0:"#5c6b5a" };
export const TC_LIGHT = { 1:"#ec134d", 2:"#1ab8c4", 3:"#1a8c56", 4:"#3a58d4", 0:"#5c6b5a" };
export const TC = (dark) => dark ? TC_DARK : TC_LIGHT;

/* ── Theme ────────────────────────────────────────────────────────── */
export const DARK = {
  dark:true,
  bg:"#0a0b09", surface:"#121310", surface2:"#1a1b18", border:"#252621",
  border2:"#1e1f1b", text:"#f2f5f0", text2:"#b8c4b6", text3:"#8a9a87",
  muted:"#8a9a87", faint:"#828779", fainter:"#21221e", ghost:"#121310",
  accent:"#ec134d", accentBg:"#ec134d18", accentBorder:"#ec134d40",
  gold:"#e8b84b", goldTint:"#f5d98a", goldBg:"#e8b84b18",
  inputBg:"#121310", btnText:"#f2f5f0", scrollThumb:"#21221e",
};
export const LIGHT = {
  dark:false,
  bg:"#f2f5f0", surface:"#edeee8", surface2:"#e3e5dc", border:"#a0a899",
  border2:"#c8ccbf", text:"#060c04", text2:"#2a3d28", text3:"#5c6b5a",
  muted:"#5a6858", faint:"#616752", fainter:"#a0a899", ghost:"#edeee8",
  accent:"#ec134d", accentBg:"#ec134d15", accentBorder:"#ec134d38",
  gold:"#c4922a", goldTint:"#fbf0d0", goldBg:"#c4922a22",
  inputBg:"#edeee8", btnText:"#f2f5f0", scrollThumb:"#c8ccbf",
};

export const Th = createContext(DARK);
export const useT = () => useContext(Th);

export const isChinese = c => /[\u4e00-\u9fff\u3400-\u4dbf]/u.test(c);
export const isChineseText = s => [...s].some(isChinese);

/* ── Speech (device voice, free) ─────────────────────────────────── */
export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
let zhVoice = null;
function pickVoice() {
  const voices = window.speechSynthesis.getVoices();
  zhVoice = voices.find(v => /zh[-_]CN/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang)) || null;
}
if (canSpeak) { pickVoice(); window.speechSynthesis.onvoiceschanged = pickVoice; }
export function speak(text, rate = 0.8) {
  if (!canSpeak || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-CN";
  if (zhVoice) u.voice = zhVoice;
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

/* ── Buttons: rounded pills with a thin outline, no fill ─────────────
   primary → red outline + red text (main action); default → grey outline.
   on → for toggles that are switched on. size: "sm" | "md". */
export function pill(t, { primary = false, on = false, size = "md" } = {}) {
  const hot = primary || on;
  return {
    background: on ? t.surface2 : "transparent",
    border: `1.5px solid ${primary ? t.accent : on ? t.text2 : t.text3}`,
    color: primary ? t.accent : on ? t.text : t.text2,
    borderRadius: 999,
    padding: size === "sm" ? "7px 16px" : "11px 22px",
    fontSize: size === "sm" ? 15 : 16,
    fontWeight: primary ? 700 : 600,
    fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap", lineHeight: 1.3,
    transition: "background .15s, border-color .15s, color .15s",
  };
}
