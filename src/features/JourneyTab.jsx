// 西 Journey tab: the original 《西游记》, page by page, every word clickable.
// All page data is pre-built (src/data/journey/*.json), so reading never calls the AI.
// Tapping a word shows its spelling instantly; the full breakdown loads like everywhere else.
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ChevronLeft, Check } from "../icons.jsx";
import { useT, isChinese, pill } from "../shared.js";
import { SegSpan, WordPane, Dots, SpeakButton } from "../components.jsx";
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

  const card = { background: t.surface, border: `1px solid ${t.border}`, borderRadius: 8, padding: "18px 20px", marginBottom: 12 };
  const nav = { ...pill(t), fontSize: 18, padding: "7px 18px" };
  const toggle = (on) => pill(t, { on, size: "sm" });
  const label = { fontSize: 13, letterSpacing: "0.2em", color: t.gold, textTransform: "uppercase", fontFamily: "monospace", cursor: "pointer", userSelect: "none" };

  const words = (segs, big) => (
    <div style={{ lineHeight: showGloss ? 3.8 : showPinyin ? 3.1 : 2.2, letterSpacing: "0.05em", wordBreak: "break-word", fontSize: big ? undefined : 15 }}>
      {segs.map((s, i) => s[0] === "\n" ? <br key={i} /> : (
        <SegSpan key={i} seg={toSeg(s)} charMap={charMap} showPinyin={showPinyin} showGloss={showGloss}
          isActive={panel.word === s[0]}
          onClick={() => onWord(toSeg(s), cache, setPanel)} />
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
        <button style={{ ...toggle(showPinyin), display: "inline-flex", alignItems: "center", gap: 6, color: showPinyin ? t.text : t.muted }} aria-pressed={showPinyin} onClick={() => setShowPinyin((v) => !v)}>{showPinyin && <Check size={15} />}Pinyin</button>
        <button style={{ ...toggle(showGloss), display: "inline-flex", alignItems: "center", gap: 6, color: showGloss ? t.text : t.muted }} aria-pressed={showGloss} onClick={() => setShowGloss((v) => !v)}>{showGloss && <Check size={15} />}English</button>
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
                <div style={{ fontSize: 14, color: t.gold, fontFamily: "monospace", letterSpacing: "0.1em" }}>西游记 · 第{CN_NUM[chapter.n]}回</div>
                <div style={{ fontSize: 20, color: t.text, fontWeight: "bold", margin: "2px 0" }}>{chapter.title}</div>
                <div style={{ fontSize: 15, color: t.muted }}>{chapter.title_en}</div>
              </div>

              {page && (
                <div key={`${chapter.n}-${pos.page}`} className="fade-in">
                  <div style={{ ...card, ...(page.t === "v" ? { borderLeft: `3px solid ${t.gold}`, background: t.surface } : {}) }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}><div style={{ ...label, cursor: "default" }}>{page.t === "v" ? "Verse · 诗" : ""}</div><SpeakButton text={page.s.map((x) => x[0]).join("").replace(/\n/g, "")} label="Play this page" /></div>
                    {words(page.s, true)}
                  </div>

                  {page.m && (
                    <div style={card}>
                      <div style={label} onClick={() => setOpen((o) => ({ ...o, modern: !o.modern }))}>{open.modern ? <ChevronDown size={14}/> : <ChevronRight size={14}/>} Plain modern Chinese · 白话</div>
                      {open.modern && <div style={{ marginTop: 6 }}>{words(page.ms, false)}</div>}
                    </div>
                  )}

                  <div style={card}>
                    <div style={label} onClick={() => setOpen((o) => ({ ...o, english: !o.english }))}>{open.english ? <ChevronDown size={14}/> : <ChevronRight size={14}/>} English</div>
                    {open.english && (
                      <div style={{ marginTop: 8, fontSize: 15, lineHeight: 1.7 }}>
                        <div style={{ color: t.text2 }}>{page.nat}</div>
                        {page.lit && page.lit !== page.nat && (
                          <div style={{ color: t.muted, fontSize: 15, marginTop: 6 }}><span style={{ color: t.faint, fontFamily: "monospace", fontSize: 13 }}>LITERAL </span>{page.lit}</div>
                        )}
                      </div>
                    )}
                  </div>

                  {page.notes?.length > 0 && (
                    <div style={card}>
                      <div style={label} onClick={() => setOpen((o) => ({ ...o, notes: !o.notes }))}>{open.notes ? <ChevronDown size={14}/> : <ChevronRight size={14}/>} Notes · 注释</div>
                      {open.notes && page.notes.map(([term, sounds, explain], i) => (
                        <div key={i} style={{ marginTop: 8, paddingTop: i ? 8 : 0, borderTop: i ? `1px solid ${t.surface2}` : "none" }}>
                          <span style={{ fontSize: 18, color: t.text, marginRight: 8 }}>{term}</span>
                          <span style={{ fontSize: 14, color: t.gold, fontFamily: "monospace" }}>{sounds}</span>
                          <div style={{ fontSize: 15, color: t.text3, lineHeight: 1.7, marginTop: 2 }}>{explain}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {!page && chapter.history && (
                <div className="fade-in" style={{ ...card, borderLeft: `3px solid ${t.accent}` }}>
                  <div style={{ ...label, cursor: "default", color: t.accent }}>Real history · 历史</div>
                  <div style={{ fontSize: 20, color: t.text, margin: "6px 0 2px", fontWeight: "bold" }}>{chapter.history.title}</div>
                  <div style={{ marginBottom: 10 }}>
                    <span style={{ fontSize: 24, color: t.text, marginRight: 8 }}>{chapter.history.zh}</span>
                    <span style={{ fontSize: 15, color: t.gold, fontFamily: "monospace" }}>{chapter.history.sounds}</span>
                  </div>
                  {chapter.history.body.map((para, i) => (
                    <p key={i} style={{ fontSize: 15, color: t.text2, lineHeight: 1.8, marginBottom: 10 }}>{para}</p>
                  ))}
                  <div style={{ fontSize: 15, color: t.muted }}>
                    {chapter.n < index.length ? "→ Next: chapter " + (chapter.n + 1) : "More chapters coming."}
                  </div>
                </div>
              )}

              {/* Page navigation */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
                <button style={nav} onClick={() => go(-1)} disabled={pos.chapter === 1 && pos.page === 0} aria-label="Previous page"><ChevronLeft size={20}/></button>
                <div style={{ flex: 1 }}>
                  <div style={{ height: 3, background: t.surface2, borderRadius: 2 }}>
                    <div style={{ height: 3, width: pct + "%", background: t.accent, borderRadius: 2, transition: "width .2s" }} />
                  </div>
                  <div style={{ fontSize: 13, color: t.muted, fontFamily: "monospace", textAlign: "center", marginTop: 4 }}>
                    {pos.page < last ? `${pos.page + 1} / ${last}` : "history"}
                  </div>
                </div>
                <button style={nav} onClick={() => go(1)} disabled={pos.chapter === index.length && pos.page >= last} aria-label="Next page"><ChevronRight size={20}/></button>
              </div>
            </>
          )}
        </div>

        <WordPane ps={panel} charMap={charMap} source="journey" onClose={() => setPanel({ status: "idle", char: null, word: null, segPinyin: null, detail: null })} />
      </div>
    </div>
  );
}
