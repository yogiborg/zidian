// 西 Journey tab: the original 《西游记》, page by page, every word clickable.
// All page data is pre-built (src/data/journey/*.json), so reading never calls the AI.
// Tapping a word shows its spelling instantly; the full breakdown loads like everywhere else.
import { useEffect, useMemo, useRef, useState } from "react";
import { useT, isChinese } from "../shared.js";
import { SegSpan, InfoPanel, Dots, attachPunct, SpeakButton, Label } from "../components.jsx";
import index from "../data/journey/index.json";

const KEY = "zidian.journey.v1";
const CN_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
const loadChapter = (n) => import(`../data/journey/ch${n}.json`).then((m) => m.default);

const toSeg = ([zh, sounds_like, en_gloss]) => ({ zh, sounds_like, en_gloss });
function charMapFrom(pages) {
  const map = {};
  for (const p of pages) for (const [zh, , , tones] of [...p.s, ...p.ms]) {
    [...zh].filter(isChinese).forEach((c, i) => {
      if (!map[c] && tones[i] != null && tones[i] !== "") map[c] = { tone: Number(tones[i]) || 0, meanings: [] };
    });
  }
  return map;
}

function readProgress() {
  try { return { chapter: 1, page: 0, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { chapter: 1, page: 0 }; }
}

export default function JourneyTab({ onWord }) {
  const t = useT();
  const [pos, setPos] = useState(readProgress);
  const [chapter, setChapter] = useState(null);
  const [panel, setPanel] = useState({ status: "idle", char: null, word: null, segPinyin: null, detail: null });
  const [showPinyin, setShowPinyin] = useState(true);
  const [showGloss, setShowGloss] = useState(false);
  const [open, setOpen] = useState({ modern: true, english: true, notes: true });
  const cache = useRef({});
  const touch = useRef(null);

  useEffect(() => {
    setChapter(null);
    loadChapter(pos.chapter).then(setChapter);
  }, [pos.chapter]);
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(pos)); }, [pos]);

  const charMap = useMemo(() => (chapter ? charMapFrom(chapter.pages) : {}), [chapter]);
  const last = chapter ? chapter.pages.length : 0; // page === last → history card
  const go = (d) => setPos((p) => {
    const page = p.page + d;
    if (page < 0) return p.chapter > 1 ? { chapter: p.chapter - 1, page: index[p.chapter - 2].pages } : p;
    if (page > last) return p.chapter < index.length ? { chapter: p.chapter + 1, page: 0 } : p;
    return { ...p, page };
  });

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const card = { background: t.surface, border: `1px solid ${t.border}`, borderRadius: 14, padding: "18px 20px", marginBottom: 12 };
  const nav = { background: t.surface2, border: `1px solid ${t.border}`, color: t.text2, borderRadius: 8, padding: "8px 16px", fontSize: 16, cursor: "pointer", fontFamily: "inherit" };
  const toggle = (on) => ({ background: on ? t.surface2 : "transparent", border: `1px solid ${on ? t.text3 : t.border}`, color: on ? t.text : t.muted, borderRadius: 20, padding: "6px 13px", fontSize: 14, fontWeight: on ? 600 : 400, cursor: "pointer", minHeight: 36 });
  const label = { cursor: "pointer", userSelect: "none", background: "none", border: "none", padding: "4px 0", textAlign: "left" };

  const words = (segs, big) => (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", rowGap: big ? 8 : 4, wordBreak: "break-word", zoom: big ? 1 : 0.88 }}>
      {attachPunct(segs.map(toSeg)).map((s, i) => s.zh === "\n" ? <span key={i} style={{ flexBasis: "100%", height: 0 }} /> : (
        <SegSpan key={i} seg={s} charMap={charMap} showPinyin={showPinyin} showGloss={showGloss}
          isActive={panel.word === s.zh}
          onClick={() => onWord(s, cache, setPanel)} />
      ))}
    </div>
  );

  const page = chapter && pos.page < last ? chapter.pages[Math.min(pos.page, last - 1)] : null;
  const pct = chapter ? Math.round((Math.min(pos.page, last) / last) * 100) : 0;

  return (
    <div className="fade-in">
      {/* Chapter picker + toggles */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
        {index.map((c) => (
          <button key={c.n} onClick={() => setPos({ chapter: c.n, page: c.n === pos.chapter ? pos.page : 0 })}
            style={{ ...toggle(c.n === pos.chapter), fontSize: 15, padding: "5px 12px" }}>第{CN_NUM[c.n] || c.n}回</button>
        ))}
        <span style={{ flex: 1 }} />
        <button style={toggle(showPinyin)} aria-pressed={showPinyin} onClick={() => setShowPinyin((v) => !v)}>{showPinyin ? "✓ " : ""}Sounds</button>
        <button style={toggle(showGloss)} aria-pressed={showGloss} onClick={() => setShowGloss((v) => !v)}>{showGloss ? "✓ " : ""}Meanings</button>
      </div>

      <div className="reader-layout">
        <div className="article-pane"
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touch.current == null) return;
            const dx = e.changedTouches[0].clientX - touch.current; touch.current = null;
            if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
          }}>
          {!chapter && <div style={{ ...card, textAlign: "center" }}><Dots /></div>}

          {chapter && (
            <>
              <div style={{ marginBottom: 10 }}>
                <div className="label zh" lang="zh-CN" style={{ letterSpacing: "0.12em" }}>西游记 · 第{CN_NUM[chapter.n]}回</div>
                <div style={{ fontSize: 18, color: t.text, fontWeight: "bold", margin: "2px 0" }}>{chapter.title}</div>
                <div style={{ fontSize: 14, color: t.muted }}>{chapter.title_en}</div>
              </div>

              {page && (
                <div key={`${chapter.n}-${pos.page}`} className="fade-in">
                  <div style={{ ...card, ...(page.t === "v" ? { borderLeft: `3px solid ${t.gold}`, background: t.surface } : {}) }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, minHeight: 34 }}>
                      <Label>{page.t === "v" ? "Verse · 诗" : "Original · 原文"}</Label>
                      <SpeakButton text={page.s.map((x) => x[0]).join("").replace(/\n/g, "")} label="Play this page" />
                    </div>
                    {words(page.s, true)}
                  </div>

                  {page.m && (
                    <div style={card}>
                      <button className="label" style={label} aria-expanded={open.modern} onClick={() => setOpen((o) => ({ ...o, modern: !o.modern }))}>{open.modern ? "▾" : "▸"} Plain modern Chinese · 白话</button>
                      {open.modern && <div style={{ marginTop: 6 }}>{words(page.ms, false)}</div>}
                    </div>
                  )}

                  <div style={card}>
                    <button className="label" style={label} aria-expanded={open.english} onClick={() => setOpen((o) => ({ ...o, english: !o.english }))}>{open.english ? "▾" : "▸"} English</button>
                    {open.english && (
                      <div style={{ marginTop: 8, fontSize: 15, lineHeight: 1.7 }}>
                        <div style={{ color: t.text2 }}>{page.nat}</div>
                        {page.lit && page.lit !== page.nat && (
                          <div style={{ color: t.muted, fontSize: 14, marginTop: 6 }}><span style={{ color: t.faint, fontSize: 12 }}>LITERAL </span>{page.lit}</div>
                        )}
                      </div>
                    )}
                  </div>

                  {page.notes?.length > 0 && (
                    <div style={card}>
                      <button className="label" style={label} aria-expanded={open.notes} onClick={() => setOpen((o) => ({ ...o, notes: !o.notes }))}>{open.notes ? "▾" : "▸"} Notes · 注释</button>
                      {open.notes && page.notes.map(([term, sounds, explain], i) => (
                        <div key={i} style={{ marginTop: 8, paddingTop: i ? 8 : 0, borderTop: i ? `1px solid ${t.surface2}` : "none" }}>
                          <span style={{ fontSize: 16, color: t.text, marginRight: 8 }}>{term}</span>
                          <span style={{ fontSize: 13, color: t.gold }}>{sounds}</span>
                          <div style={{ fontSize: 14, color: t.text3, lineHeight: 1.7, marginTop: 2 }}>{explain}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!page && chapter.history && (
                <div className="fade-in" style={{ ...card, borderLeft: `3px solid ${t.accent}` }}>
                  <Label style={{ color: t.accent }}>Real history · 历史</Label>
                  <div style={{ fontSize: 18, color: t.text, margin: "6px 0 2px", fontWeight: "bold" }}>{chapter.history.title}</div>
                  <div style={{ marginBottom: 10 }}>
                    <span style={{ fontSize: 22, color: t.text, marginRight: 8 }}>{chapter.history.zh}</span>
                    <span style={{ fontSize: 14, color: t.gold }}>{chapter.history.sounds}</span>
                  </div>
                  {chapter.history.body.map((para, i) => (
                    <p key={i} style={{ fontSize: 15, color: t.text2, lineHeight: 1.8, marginBottom: 10 }}>{para}</p>
                  ))}
                  <div style={{ fontSize: 14, color: t.muted }}>
                    {chapter.n < index.length ? "→ Next: chapter " + (chapter.n + 1) : "More chapters coming."}
                  </div>
                </div>
              )}

              {/* Page navigation */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
                <button style={nav} onClick={() => go(-1)} disabled={pos.chapter === 1 && pos.page === 0}>‹</button>
                <div style={{ flex: 1 }}>
                  <div style={{ height: 3, background: t.surface2, borderRadius: 2 }}>
                    <div style={{ height: 3, width: pct + "%", background: t.brand, borderRadius: 2, transition: "width .2s" }} />
                  </div>
                  <div style={{ fontSize: 12, color: t.muted, textAlign: "center", marginTop: 4 }}>
                    {pos.page < last ? `${pos.page + 1} / ${last}` : "history"}
                  </div>
                </div>
                <button style={nav} onClick={() => go(1)} disabled={pos.chapter === index.length && pos.page >= last}>›</button>
              </div>
            </>
          )}
        </div>

        <div className={`info-pane${panel.status === "idle" ? " idle" : ""}`}>
          <InfoPanel ps={panel} charMap={charMap} source="journey" onClose={() => setPanel({ status: "idle", char: null, word: null, segPinyin: null, detail: null })} />
        </div>
      </div>
    </div>
  );
}
