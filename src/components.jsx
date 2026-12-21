// Shared UI: clickable word (SegSpan), the breakdown panel (InfoPanel), and small pieces.
import { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { TC, TONE_MARK, TONE_NAME, useT, isChinese, canSpeak, speak } from "./shared.js";
import { WordActions, WriteItButton } from "./features/WordActions.jsx";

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

const toneColor = (t, charMap, ch) => {
  const c = charMap[ch];
  return c ? (TC(t.dark)[c.tone] || TC(t.dark)[0]) : t.text;
};

export function SegSpan({ seg, charMap, showPinyin, showGloss, isActive, onClick }) {
  const t = useT();
  const [hov, setHov] = useState(false);
  const hasZh = seg.zh && [...seg.zh].some(isChinese);
  if (!hasZh) return <span className="zh" lang="zh-CN" style={{color:t.text, display:"inline-block", fontSize:22, lineHeight:1.35, padding:"2px 4px"}}>{seg.lead}{seg.zh}{seg.trail}</span>;
  const zhChars = [...seg.zh];
  const firstCh = zhChars.find(isChinese);
  const activeColor = t.tones ? toneColor(t, charMap, firstCh) : t.accent;
  const sounds = seg.sounds_like || seg.pinyin;
  return (
    <span role="button" tabIndex={0} aria-pressed={!!isActive}
      aria-label={[seg.zh, sounds, seg.en_gloss].filter(Boolean).join(", ")}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick?.(); } }}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{
        display:"inline-flex", flexDirection:"column", alignItems:"center",
        cursor:"pointer", margin:"0 1px 4px", verticalAlign:"top", padding:"3px 5px", borderRadius:8,
        background: isActive ? activeColor + "22" : hov ? t.surface2 : "transparent",
        boxShadow: isActive ? `inset 0 -2px 0 ${activeColor}` : "none",
        transition:"background .1s",
      }}>
      <span className="zh" lang="zh-CN" aria-hidden="true" style={{fontSize:24, lineHeight:1.3}}>
        {seg.lead && <span style={{color:t.muted}}>{seg.lead}</span>}
        {zhChars.map((ch, ci) => (
          <span key={ci} style={{color: isChinese(ch) && t.tones ? toneColor(t, charMap, ch) : t.text}}>{ch}</span>
        ))}
        {seg.trail && <span style={{color:t.muted}}>{seg.trail}</span>}
      </span>
      {showPinyin && sounds && (
        <span className="ui" aria-hidden="true" style={{fontSize:13, color:isActive?activeColor:t.text3, lineHeight:1.3, marginTop:2, maxWidth:"8em", textAlign:"center"}}>
          {sounds}
        </span>
      )}
      {showGloss && seg.en_gloss && (
        <span className="ui clamp2" aria-hidden="true" style={{fontSize:12, color:t.faint, lineHeight:1.3, marginTop:1, maxWidth:"7.5em", textAlign:"center"}}>
          {seg.en_gloss}
        </span>
      )}
    </span>
  );
}

/* ── Stroke animation ─────────────────────────────────────────────── */
// Each character draws itself stroke by stroke, on a loop (like a GIF).
// With reduced motion on, it shows the finished character and a replay button instead.
function StrokeChar({ ch, size, color }) {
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
      strokeColor: color, outlineColor: t.surface2, radicalColor: null,
      strokeAnimationSpeed: 1, delayBetweenStrokes: 250, delayBetweenLoops: 1600,
      onLoadCharDataSuccess: () => { if (!gone && !still) w.loopCharacterAnimation(); },
      onLoadCharDataError: () => { if (!gone) setFailed(true); },
    });
    writer.current = w;
    return () => { gone = true; try { w.pauseAnimation(); } catch {} };
  }, [ch, size, color, t.surface2, still]);
  return (
    <div style={{ position: "relative", width: size, height: size, borderRadius: 10, background: t.bg, border: `1px solid ${t.border}` }}>
      <svg aria-hidden="true" width={size} height={size} style={{ position: "absolute", inset: 0 }}>
        <g stroke={t.border} strokeDasharray="3 4" strokeWidth="1">
          <line x1="0" y1={size/2} x2={size} y2={size/2}/><line x1={size/2} y1="0" x2={size/2} y2={size}/>
        </g>
      </svg>
      <div ref={box} role="img" aria-label={`How to write ${ch}, stroke by stroke`} style={{ position: "relative" }} />
      {failed && <div className="zh" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: size * 0.7, color }}>{ch}</div>}
      {still && !failed && (
        <button onClick={() => writer.current?.animateCharacter()} aria-label={`Play strokes for ${ch}`}
          style={{ position: "absolute", right: 4, bottom: 4, width: 26, height: 26, borderRadius: 13, border: `1px solid ${t.border}`, background: t.surface2, color: t.text2, cursor: "pointer", fontSize: 11 }}>▶</button>
      )}
    </div>
  );
}

export function StrokeAnimation({ word, charMap = {} }) {
  const t = useT();
  const chars = [...(word || "")].filter(isChinese);
  if (!chars.length) return null;
  const size = chars.length > 2 ? 76 : 96;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {chars.map((ch, i) => (
        <StrokeChar key={ch + i} ch={ch} size={size} color={t.tones ? toneColor(t, charMap, ch) : t.text} />
      ))}
    </div>
  );
}

/* ── Info panel (sidebar on desktop, slide-up sheet on phones) ────── */
// 1. The word: how it sounds, its tones, when it dates from, Save.
// 2. Parts.  3. Definitions.  4. Strokes, drawn on a loop, with writing practice.
export function InfoPanel({ ps, charMap, source, onClose }) {
  const t = useT();
  const word = ps?.word || ps?.char || "";
  const basic = charMap[ps?.char];
  const glow = basic ? (TC(t.dark)[basic.tone]||TC(t.dark)[0]) : t.brand;

  if (!ps || ps.status==="idle") return (
    <div style={{textAlign:"center",padding:"32px 12px",color:t.muted,fontSize:15,lineHeight:1.8}}>
      <div className="zh" aria-hidden="true" style={{fontSize:40,color:t.fainter,marginBottom:8,lineHeight:1}}>字</div>
      Tap any word to hear it,<br/>see what it means, and save it.
    </div>
  );

  const d = ps.detail;
  const sounds = ps.segSounds || d?.sounds_like || ps.segPinyin || basic?.pinyin || "";
  const toneChars = [...word].filter(ch => isChinese(ch) && charMap[ch]);
  const defs = d?.definitions || [];
  const dates = (d?.dates || []).filter(x => x?.when);
  const meaning = defs[0]?.definition || basic?.meanings?.slice(0,2).join(", ") || "";
  const tones = Object.fromEntries(toneChars.map(ch=>[ch,charMap[ch].tone]));
  const pill = {display:"inline-flex",alignItems:"center",gap:5,padding:"3px 10px",borderRadius:14,background:t.surface2,border:`1px solid ${t.border}`,fontSize:13,color:t.text2};

  return (
    <div aria-live="polite">
      {onClose && (
        <button className="sheet-close" onClick={onClose} aria-label="Close word details"
          style={{position:"absolute",top:10,right:12,width:40,height:40,alignItems:"center",justifyContent:"center",background:t.surface2,border:`1px solid ${t.border}`,borderRadius:20,color:t.text2,fontSize:20,cursor:"pointer"}}>×</button>
      )}

      {/* 1 · The word */}
      <div className="zh" lang="zh-CN" style={{fontSize:word.length>1?46:64, fontWeight:700, lineHeight:1.05, marginBottom:6, paddingRight:44, textShadow:`0 0 18px ${glow}33`}}>
        {[...word].map((ch,i) => (
          <span key={i} style={{color: isChinese(ch) && t.tones ? toneColor(t, charMap, ch) : t.text}}>{ch}</span>
        ))}
      </div>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
        <span style={{fontSize:18, color:t.gold}}>{sounds}</span>
        <SpeakButton text={word} label={`Play ${word}`} />
      </div>
      {(toneChars.length > 0 || dates.length > 0) && (
        <div className="ui" style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:6}}>
          {toneChars.map((ch,i) => {
            const tone = charMap[ch].tone || 0;
            return (
              <span key={"t"+i} title={TONE_NAME[tone]} style={pill}>
                <span className="zh" lang="zh-CN" style={{color:t.tones ? TC(t.dark)[tone] : t.text, fontSize:15}}>{ch}</span>
                {tone ? `${["","1st","2nd","3rd","4th"][tone]} tone` : "neutral"}
              </span>
            );
          })}
          {dates.map((x,i) => (
            <span key={"d"+i} title={x.what} aria-label={`${x.when}: ${x.what || ""}`}
              style={{...pill, background:t.goldBg, borderColor:"transparent", color:t.gold}}>{x.when}</span>
          ))}
        </div>
      )}
      <WordActions zh={word} source={source} sounds={sounds} meaning={meaning} tones={tones} write={false}/>

      {ps.status==="loading-detail" && !d && (
        <div style={{color:t.muted,fontSize:14,paddingTop:6,display:"flex",gap:10,alignItems:"center"}}><Dots/> Looking it up…</div>
      )}

      {/* 2 · Parts */}
      {d?.components?.length>0 && (
        <Sec label="Parts">
          {d.components.map((c,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:12,background:t.bg,borderRadius:10,padding:"8px 12px",marginBottom:6}}>
              <span className="zh" lang="zh-CN" style={{fontSize:22,minWidth:26,color:t.text}}>{c.part}</span>
              <span style={{fontSize:14,color:t.gold,minWidth:48}}>{c.sounds_like||c.pinyin}</span>
              <span style={{fontSize:14,color:t.text2}}>{c.meaning}</span>
            </div>
          ))}
        </Sec>
      )}

      {/* 3 · Definitions */}
      {(defs.length>0 || (!d && basic?.meanings?.length>0)) && (
        <Sec label="Definitions">
          {defs.length>0 ? defs.map((m,i)=>(
            <div key={i} style={{display:"flex",gap:8,alignItems:"baseline",marginBottom:8}}>
              {m.part_of_speech && <span className="ui" style={{flexShrink:0,background:t.goldBg,borderRadius:6,color:t.gold,fontSize:12,padding:"2px 7px"}}>{m.part_of_speech}</span>}
              <span style={{fontSize:i===0?17:15,color:i===0?t.text:t.text2,lineHeight:1.5}}>{m.definition}</span>
            </div>
          )) : <div style={{fontSize:16,color:t.text2}}>{basic.meanings.slice(0,3).join(", ")}</div>}
        </Sec>
      )}

      {/* 4 · Strokes */}
      {[...word].some(isChinese) && (
        <Sec label={d?.stroke_count ? `Strokes · ${d.stroke_count}` : "Strokes"}>
          <StrokeAnimation word={word} charMap={charMap} />
          <div style={{marginTop:10}}>
            <WriteItButton zh={word} sounds={sounds} meaning={meaning} tones={tones} label="✍ Practise writing" />
          </div>
        </Sec>
      )}
    </div>
  );
}
