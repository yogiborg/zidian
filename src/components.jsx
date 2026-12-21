// Shared UI: clickable word (SegSpan), the breakdown panel (InfoPanel), and small pieces.
import { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { TONE_NAME, useT, isChinese, canSpeak, speak } from "./shared.js";
import { WordActions } from "./features/WordActions.jsx";

/* ── Small UI pieces ──────────────────────────────────────────────── */
export function Dots() {
  return <span role="status" aria-label="Loading" style={{display:"inline-flex",gap:5,alignItems:"center"}}>
    <span className="dot"/><span className="dot"/><span className="dot"/>
  </span>;
}

// Brand section label: gold, small caps, letter-spaced (readable size).
export function Label({ children, style }) {
  return <div className="label" style={style}>{children}</div>;
}

export function Sec({label, children}) {
  const t = useT();
  return <section style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${t.border}`}}>
    <Label style={{marginBottom:8}}>{label}</Label>
    {children}
  </section>;
}

// Plays Chinese text with the device's voice. Hidden where the browser can't speak.
export function SpeakButton({ text, size = 34, label }) {
  const t = useT();
  if (!canSpeak || !text) return null;
  return (
    <button onClick={(e) => { e.stopPropagation(); speak(text); }} aria-label={label || `Play ${text}`} title="Listen"
      style={{display:"inline-grid",placeItems:"center",width:size,height:size,flexShrink:0,borderRadius:size/2,
        background:t.surface2,border:`1px solid ${t.border}`,color:t.text2,cursor:"pointer",fontSize:size*0.45,lineHeight:1}}>
      <svg width={size*0.5} height={size*0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>
      </svg>
    </button>
  );
}

/* ── Word span ────────────────────────────────────────────────────── */
// Keep punctuation on the same line as its word: closing marks (，。！？」…) join the word
// before them, opening marks (「《“（) join the word after them.
const PUNCT = /^[\p{P}\p{S}\s]+$/u;
const OPENING = /^[「『《“‘（(〈【]+$/u;
export function attachPunct(segs) {
  const out = [];
  let lead = "";
  for (const seg of segs) {
    const zh = seg.zh || "";
    if (zh === "\n") { out.push(seg); continue; }
    if (zh && PUNCT.test(zh)) {
      if (OPENING.test(zh.trim())) { lead += zh.trim(); continue; }
      const prev = out[out.length - 1];
      if (prev && prev.zh !== "\n") { out[out.length - 1] = { ...prev, trail: (prev.trail || "") + zh.trim() }; continue; }
    }
    out.push(lead ? { ...seg, lead } : seg);
    lead = "";
  }
  return out;
}

/* ── Tones without colour ───────────────────────────────────────── */
// A tiny pitch line after each syllable: high-flat, rising, dipping, falling (dot = neutral).
// Lets you read the tone without sound, in almost no space.
const TONE_PATH = { 1: "M1 2H11", 2: "M1 9L11 1", 3: "M1 2C2 11 10 11 11 2", 4: "M1 1L11 9" };
export function ToneGlyph({ tone }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 12 10" width="0.7em" height="0.6em"
      style={{ display: "inline-block", verticalAlign: "0.1em", marginLeft: "0.15em", overflow: "visible", flexShrink: 0 }}>
      {TONE_PATH[tone]
        ? <path d={TONE_PATH[tone]} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        : <circle cx="6" cy="6" r="1.4" fill="currentColor" />}
    </svg>
  );
}

// The English-style sound spelling, with each syllable followed by its pitch line.
export function Sounds({ text, word, charMap = {}, style }) {
  const hz = [...(word || "")].filter(isChinese);
  const tones = hz.map(ch => charMap[ch]?.tone);
  const known = tones.some(x => x !== undefined);
  const syl = (text || "").split(/[\s\-]+/).filter(Boolean);
  if (!text && !known) return null;
  const glyph = (tone, i) => tone === undefined ? null : <ToneGlyph key={"g"+i} tone={tone} />;
  return (
    <span style={{ whiteSpace: "normal", ...style }}>
      {known && syl.length === hz.length
        ? syl.map((s, i) => <span key={i} style={{ whiteSpace: "nowrap" }}>{i > 0 && " "}{s}{glyph(tones[i], i)}</span>)
        : <>{text}{known && <span style={{ whiteSpace: "nowrap", marginLeft: 4 }}>{tones.map(glyph)}</span>}</>}
    </span>
  );
}
const toneWords = (word, charMap) =>
  [...(word || "")].filter(ch => isChinese(ch) && charMap[ch]).map(ch => TONE_NAME[charMap[ch].tone || 0].split(",")[0]).join(", ");

export function SegSpan({ seg, charMap, showPinyin, showGloss, isActive, onClick }) {
  const t = useT();
  const [hov, setHov] = useState(false);
  const hasZh = seg.zh && [...seg.zh].some(isChinese);
  if (!hasZh) return <span className="zh" lang="zh-CN" style={{color:t.text2, display:"inline-block", fontSize:22, lineHeight:1.35, padding:"3px 4px"}}>{seg.lead}{seg.zh}{seg.trail}</span>;
  const sounds = seg.sounds_like || seg.pinyin;
  const tw = toneWords(seg.zh, charMap);
  return (
    <span role="button" tabIndex={0} aria-pressed={!!isActive}
      aria-label={[seg.zh, sounds, tw && `tones: ${tw}`, seg.en_gloss].filter(Boolean).join(", ")}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick?.(); } }}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{
        display:"inline-flex", flexDirection:"column", alignItems:"center",
        cursor:"pointer", margin:"0 1px 6px", verticalAlign:"top", padding:"3px 5px", borderRadius:8,
        background: isActive ? t.brand + "26" : hov ? t.surface2 : "transparent",
        boxShadow: isActive ? `inset 0 -2px 0 ${t.brand}` : "none",
        transition:"background .1s",
      }}>
      <span className="zh" lang="zh-CN" aria-hidden="true" style={{fontSize:24, lineHeight:1.3, color:t.text}}>
        {seg.lead && <span style={{color:t.muted}}>{seg.lead}</span>}
        {seg.zh}
        {seg.trail && <span style={{color:t.muted}}>{seg.trail}</span>}
      </span>
      {showPinyin && (sounds || tw) && (
        <span aria-hidden="true" style={{fontSize:13, color:isActive?t.text:t.text3, lineHeight:1.3, marginTop:2, maxWidth:"9em", textAlign:"center"}}>
          <Sounds text={sounds} word={seg.zh} charMap={charMap} />
        </span>
      )}
      {showGloss && seg.en_gloss && (
        <span className="clamp2" aria-hidden="true" style={{fontSize:12, color:t.faint, lineHeight:1.3, marginTop:1, maxWidth:"7.5em", textAlign:"center"}}>
          {seg.en_gloss}
        </span>
      )}
    </span>
  );
}

/* ── Stroke animation ─────────────────────────────────────────────── */
// Each character draws itself stroke by stroke, on a loop (like a GIF), in the brand red.
// With reduced motion on, it shows the finished character and a replay button instead.
function StrokeChar({ ch, size }) {
  const t = useT();
  const box = useRef(null);
  const writer = useRef(null);
  const [failed, setFailed] = useState(false);
  const still = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (!box.current) return;
    box.current.innerHTML = "";
    setFailed(false);
    let gone = false;
    const w = HanziWriter.create(box.current, ch, {
      width: size, height: size, padding: 6,
      showCharacter: !!still, showOutline: true,
      strokeColor: t.brand, outlineColor: t.surface2, radicalColor: null,
      strokeAnimationSpeed: 1, delayBetweenStrokes: 250, delayBetweenLoops: 1600,
      onLoadCharDataSuccess: () => { if (!gone && !still) w.loopCharacterAnimation(); },
      onLoadCharDataError: () => { if (!gone) setFailed(true); },
    });
    writer.current = w;
    return () => { gone = true; try { w.pauseAnimation(); } catch {} };
  }, [ch, size, t.brand, t.surface2, still]);
  return (
    <div style={{ position: "relative", width: size, height: size, borderRadius: 10, background: t.bg, border: `1px solid ${t.border}` }}>
      <svg aria-hidden="true" width={size} height={size} style={{ position: "absolute", inset: 0 }}>
        <g stroke={t.border} strokeDasharray="3 4" strokeWidth="1">
          <line x1="0" y1={size/2} x2={size} y2={size/2}/><line x1={size/2} y1="0" x2={size/2} y2={size}/>
        </g>
      </svg>
      <div ref={box} role="img" aria-label={`How to write ${ch}, stroke by stroke`} style={{ position: "relative" }} />
      {failed && <div className="zh" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: size * 0.7, color: t.text }}>{ch}</div>}
      {still && !failed && (
        <button onClick={() => writer.current?.animateCharacter()} aria-label={`Play strokes for ${ch}`}
          style={{ position: "absolute", right: 4, bottom: 4, width: 26, height: 26, borderRadius: 13, border: `1px solid ${t.border}`, background: t.surface2, color: t.text2, cursor: "pointer", fontSize: 11 }}>▶</button>
      )}
    </div>
  );
}

export function StrokeAnimation({ word }) {
  const chars = [...(word || "")].filter(isChinese);
  if (!chars.length) return null;
  const size = chars.length > 2 ? 72 : 88;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {chars.map((ch, i) => <StrokeChar key={ch + i} ch={ch} size={size} />)}
    </div>
  );
}

/* ── Info panel (sidebar on desktop, half-height sheet on phones) ── */
// 1. The word, its sounds + pitch lines, Save.  2. Parts.  3. Definitions.
// 4. Time period (a line of context + a phrase per date).  5. Strokes.
const isPhone = () => typeof window !== "undefined" && window.matchMedia?.("(max-width: 760px)").matches;

export function InfoPanel({ ps, charMap, source, onClose }) {
  const t = useT();
  const word = ps?.word || ps?.char || "";
  const basic = charMap[ps?.char];

  // On phones the sheet covers the bottom half: scroll the tapped word into the top half,
  // so you can still see it and the words around it.
  useEffect(() => {
    if (!word || !isPhone()) return;
    requestAnimationFrame(() => {
      const a = document.activeElement;
      const el = a?.getAttribute?.("aria-pressed") === "true" ? a : document.querySelector('[role="button"][aria-pressed="true"]');
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const target = window.innerHeight * 0.2;
      if (Math.abs(top - target) > 40) window.scrollBy({ top: top - target, behavior: "smooth" });
    });
  }, [word]);

  if (!ps || ps.status==="idle") return (
    <div style={{textAlign:"center",padding:"32px 12px",color:t.muted,fontSize:15,lineHeight:1.7}}>
      <div className="zh" aria-hidden="true" style={{fontSize:40,color:t.brand,opacity:.5,marginBottom:8,lineHeight:1}}>字</div>
      Tap any word to hear it,<br/>see what it means, and save it.
    </div>
  );

  const d = ps.detail;
  const sounds = ps.segSounds || d?.sounds_like || ps.segPinyin || basic?.pinyin || "";
  const toneChars = [...word].filter(ch => isChinese(ch) && charMap[ch]);
  const defs = d?.definitions || [];
  const periods = (d?.time_period || d?.dates || []).filter(x => x?.when);
  const meaning = defs[0]?.definition || basic?.meanings?.slice(0,2).join(", ") || "";
  const tones = Object.fromEntries(toneChars.map(ch=>[ch,charMap[ch].tone]));

  return (
    <div aria-live="polite">
      {onClose && (
        <button className="sheet-close" onClick={onClose} aria-label="Close word details"
          style={{position:"absolute",top:10,right:12,width:40,height:40,alignItems:"center",justifyContent:"center",background:t.surface2,border:`1px solid ${t.border}`,borderRadius:20,color:t.text2,fontSize:20,cursor:"pointer"}}>×</button>
      )}

      {/* 1 · The word */}
      <div style={{display:"flex",alignItems:"flex-end",gap:14,flexWrap:"wrap",paddingRight:44,marginBottom:4}}>
        <div className="zh" lang="zh-CN" style={{fontSize:word.length>2?40:52, fontWeight:700, lineHeight:1.05, color:t.text}}>{word}</div>
        <SpeakButton text={word} label={`Play ${word}`} />
      </div>
      <div style={{fontSize:18, color:t.gold, marginBottom:4}} title={toneWords(word, charMap)}>
        <Sounds text={sounds} word={word} charMap={charMap} />
      </div>
      {meaning && <div style={{fontSize:15,color:t.text2,marginBottom:6}}>{meaning}</div>}
      <WordActions zh={word} source={source} sounds={sounds} meaning={meaning} tones={tones} write={false}/>

      {ps.status==="loading-detail" && !d && (
        <div style={{color:t.muted,fontSize:14,paddingTop:6,display:"flex",gap:10,alignItems:"center"}}><Dots/> Looking it up…</div>
      )}

      {/* 2 · Parts */}
      {d?.components?.length>0 && (
        <Sec label="Parts">
          {d.components.map((c,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"6px 0",borderBottom:i<d.components.length-1?`1px solid ${t.border2}`:"none"}}>
              <span className="zh" lang="zh-CN" style={{fontSize:22,minWidth:26,color:t.text}}>{c.part}</span>
              <span style={{fontSize:14,color:t.gold,minWidth:52}}><Sounds text={c.sounds_like||c.pinyin} word={c.part} charMap={charMap} /></span>
              <span style={{fontSize:14,color:t.text2}}>{c.meaning}</span>
            </div>
          ))}
        </Sec>
      )}

      {/* 3 · Definitions */}
      {defs.length>0 && (
        <Sec label="Definitions">
          {defs.map((m,i)=>(
            <div key={i} style={{display:"flex",gap:8,alignItems:"baseline",marginBottom:6}}>
              {m.part_of_speech && <span style={{flexShrink:0,background:t.goldBg,borderRadius:6,color:t.gold,fontSize:12,padding:"2px 7px"}}>{m.part_of_speech}</span>}
              <span style={{fontSize:15,color:i===0?t.text:t.text2,lineHeight:1.5}}>{m.definition}</span>
            </div>
          ))}
        </Sec>
      )}

      {/* 4 · Time period */}
      {periods.length>0 && (
        <Sec label="Time period">
          <ol style={{listStyle:"none",display:"grid",gap:10}}>
            {periods.map((x,i)=>(
              <li key={i} style={{display:"grid",gridTemplateColumns:"auto 1fr",gap:"2px 10px",alignItems:"baseline"}}>
                <span style={{gridRow:"span 2",background:t.goldBg,color:t.gold,borderRadius:12,padding:"2px 9px",fontSize:12,fontWeight:600,whiteSpace:"nowrap"}}>{x.when}</span>
                <span style={{fontSize:14,color:t.text2,lineHeight:1.45}}>{x.what}</span>
                {x.phrase && (
                  <span style={{fontSize:13,color:t.muted,lineHeight:1.45}}>
                    <span className="zh" lang="zh-CN" style={{color:t.text,fontSize:15}}>{x.phrase}</span>{x.phrase_en && <> · {x.phrase_en}</>}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </Sec>
      )}

      {/* 5 · Strokes */}
      {[...word].some(isChinese) && (
        <Sec label="Strokes">
          <StrokeAnimation word={word} />
        </Sec>
      )}
    </div>
  );
}
