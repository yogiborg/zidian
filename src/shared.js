// Shared theme + helpers used by App.jsx and the feature tabs in src/features/.
//
// Brand: warm ink-black with sage greys, cinnabar red (#ec134d), gold, serif type
// (Georgia + Noto Serif SC), letter-spaced ZÌDIǍN wordmark, glowing 字.
// The palette below is the owner's; colours used for TEXT were only lightened/darkened
// (same hue) until they reach 4.5:1 contrast (WCAG AA). Decorative colours are unchanged.
import { createContext, useContext } from "react";

/* ── Tone colours (theme-aware: call TC(isDark)) ──────────────────── */
export const TC_DARK  = { 1:"#f0406f", 2:"#2adfe8", 3:"#3dd68c", 4:"#6b8af5", 0:"#8a9a87" };
export const TC_LIGHT = { 1:"#c61041", 2:"#106e75", 3:"#157246", 4:"#3a58d4", 0:"#5a6858" };
export const TC = (dark) => dark ? TC_DARK : TC_LIGHT;

// Tone shown without colour too (for colour-blind readers and screen readers).
export const TONE_MARK = { 1:"ˉ", 2:"ˊ", 3:"ˇ", 4:"ˋ", 0:"·" };
export const TONE_NAME = { 1:"1st tone, high and flat", 2:"2nd tone, rising", 3:"3rd tone, dipping", 4:"4th tone, falling", 0:"neutral tone, light" };

/* ── Theme ────────────────────────────────────────────────────────── */
export const DARK = {
  dark:true,
  brand:"#ec134d",                                     // logo, glows, fills
  bg:"#0a0b09", surface:"#121310", surface2:"#1a1b18", border:"#2a2c26",
  border2:"#1e1f1b", text:"#f2f5f0", text2:"#a8b5a6", text3:"#8a9a87",
  muted:"#8a9a87", faint:"#828779", fainter:"#3a3c35", ghost:"#21221e",
  accent:"#f0406f", accentBg:"#ec134d1c", accentBorder:"#ec134d55",   // red as text
  btn:"#cf0f47", btnText:"#ffffff",                                   // red button
  gold:"#e8b84b", goldTint:"#f5d98a", goldBg:"#e8b84b18",
  inputBg:"#121310", scrollThumb:"#2a2c26",
};
export const LIGHT = {
  dark:false,
  brand:"#ec134d",
  bg:"#f2f5f0", surface:"#f8f9f5", surface2:"#e3e5dc", border:"#c8ccbf",
  border2:"#d6d9ce", text:"#060c04", text2:"#2a3d28", text3:"#4f5d4d",
  muted:"#5a6858", faint:"#616752", fainter:"#a0a899", ghost:"#e3e5dc",
  accent:"#c61041", accentBg:"#ec134d12", accentBorder:"#ec134d45",
  btn:"#cf0f47", btnText:"#ffffff",
  gold:"#7f5e1b", goldTint:"#fbf0d0", goldBg:"#c4922a22",
  inputBg:"#ffffff", scrollThumb:"#c8ccbf",
};

// Fonts: serif is the brand (headings, Chinese, reading text); sans for small UI controls.
export const FONT_SERIF = `Georgia, "Noto Serif SC", "Songti SC", "STSong", serif`;
export const FONT_ZH = `"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif`;
export const FONT_UI = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif`;

export const Th = createContext(DARK);
export const useT = () => useContext(Th);

export const isChinese = c => /[一-鿿㐀-䶿]/u.test(c);
export const isChineseText = s => [...s].some(isChinese);

/* ── Speech: say Chinese out loud with the device's built-in voice (free, offline) ── */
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
