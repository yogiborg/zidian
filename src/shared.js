// Shared theme + helpers used by App.jsx and the feature tabs in src/features/.
import { createContext, useContext } from "react";

/* ── Tone colours (theme-aware: call TC(isDark)) ──────────────────── */
// Tone colours: same hues as before (1 red, 2 teal, 3 green, 4 blue), softened and
// tuned to stay readable on both backgrounds.
export const TC_DARK  = { 1:"#ff6b81", 2:"#4fd1c5", 3:"#68d391", 4:"#7f9cf5", 0:"#a0a7b4" };
export const TC_LIGHT = { 1:"#d6264f", 2:"#0b7671", 3:"#2a7a52", 4:"#3b5bdb", 0:"#6b7280" };
export const TC = (dark) => dark ? TC_DARK : TC_LIGHT;

/* ── Theme ────────────────────────────────────────────────────────── */
// Every text colour is ≥4.5:1 contrast on its surface (WCAG AA), except "fainter"/"ghost",
// which are only used for decoration (dividers, placeholders).
export const DARK = {
  dark:true,
  bg:"#0e1014", surface:"#161920", surface2:"#1e222b", border:"#2a2f3a",
  border2:"#232733", text:"#eceef2", text2:"#c9ced8", text3:"#a9b0bd",
  muted:"#9aa2b1", faint:"#8b93a1", fainter:"#5b6270", ghost:"#2a2f3a",
  accent:"#fb5872", accentBg:"#fb58721f", accentBorder:"#fb587266",
  gold:"#f2c46d", goldTint:"#f8dea6", goldBg:"#f2c46d1f",
  inputBg:"#12151b", btnText:"#1a0a0e", scrollThumb:"#2a2f3a",
};
export const LIGHT = {
  dark:false,
  bg:"#f6f6f3", surface:"#ffffff", surface2:"#f0f0ec", border:"#e0e0da",
  border2:"#e8e8e3", text:"#16181d", text2:"#363b45", text3:"#4b5260",
  muted:"#5d6470", faint:"#636a76", fainter:"#b3b8c0", ghost:"#e8e8e3",
  accent:"#c81640", accentBg:"#c8164012", accentBorder:"#c8164055",
  gold:"#82570a", goldTint:"#fbf0d0", goldBg:"#82570a14",
  inputBg:"#ffffff", btnText:"#ffffff", scrollThumb:"#d4d4ce",
};

// Fonts: the device's own modern UI font, and its own Chinese font (sharper than webfonts).
export const FONT_UI = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif`;
export const FONT_ZH = `"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", sans-serif`;

export const Th = createContext(DARK);
export const useT = () => useContext(Th);

export const isChinese = c => /[\u4e00-\u9fff\u3400-\u4dbf]/u.test(c);
export const isChineseText = s => [...s].some(isChinese);
