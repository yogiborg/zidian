// Shared UI: clickable word (SegSpan), the breakdown panel (InfoPanel), and small pieces.
import { useState } from "react";
import { TC, TONE_MARK, TONE_NAME, useT, isChinese, canSpeak, speak } from "./shared.js";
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

/* ── Info panel (sidebar on desktop, slide-up sheet on phones) ────── */
// Order: the word → how to say it → its tones → what it means → save/write → the deeper story.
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

  return (
    <div aria-live="polite">
      {onClose && (
        <button className="sheet-close" onClick={onClose} aria-label="Close word details"
          style={{position:"absolute",top:10,right:12,width:40,height:40,alignItems:"center",justifyContent:"center",background:t.surface2,border:`1px solid ${t.border}`,borderRadius:20,color:t.text2,fontSize:20,cursor:"pointer"}}>×</button>
      )}

      {/* The word */}
      <div className="zh" lang="zh-CN" style={{fontSize:word.length>1?46:64, fontWeight:700, lineHeight:1.05, marginBottom:6, paddingRight:44, textShadow:`0 0 18px ${glow}33`}}>
        {[...word].map((ch,i) => (
          <span key={i} style={{color: isChinese(ch) && t.tones ? toneColor(t, charMap, ch) : t.text}}>{ch}</span>
        ))}
      </div>

      {/* How to say it */}
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
        <span style={{fontSize:18, color:t.gold, fontFamily:"inherit"}}>{sounds}</span>
        <SpeakButton text={word} label={`Play ${word}`} />
      </div>

      {/* Tones, shown with marks and words as well as colour */}
      {toneChars.length > 0 && (
        <div className="ui" style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:12}}>
          {toneChars.map((ch,i) => {
            const tone = charMap[ch].tone || 0;
            return (
              <span key={i} title={TONE_NAME[tone]} style={{display:"inline-flex",alignItems:"center",gap:5,padding:"3px 9px",borderRadius:14,
                background:t.surface2,border:`1px solid ${t.border}`,fontSize:13,color:t.text2}}>
                <span className="zh" lang="zh-CN" style={{color:t.tones ? TC(t.dark)[tone] : t.text, fontSize:15}}>{ch}</span>
                {tone ? `${["","1st","2nd","3rd","4th"][tone]} tone` : "neutral"}
              </span>
            );
          })}
        </div>
      )}

      {/* What it means — first, before the history */}
      {defs.length>0 && (
        <div style={{marginBottom:10}}>
          {defs.slice(0,3).map((m,i)=>(
            <div key={i} style={{display:"flex",gap:8,alignItems:"baseline",marginBottom:6}}>
              {m.part_of_speech && <span className="ui" style={{flexShrink:0,background:t.goldBg,borderRadius:6,color:t.gold,fontSize:12,padding:"2px 7px"}}>{m.part_of_speech}</span>}
              <span style={{fontSize:i===0?17:15,color:i===0?t.text:t.text2,lineHeight:1.5}}>{m.definition}</span>
            </div>
          ))}
        </div>
      )}
      {!d && basic?.meanings?.length>0 && (
        <div style={{fontSize:16,color:t.text2,marginBottom:10}}>{basic.meanings.slice(0,3).join(", ")}</div>
      )}

      <WordActions zh={word} source={source}
        sounds={sounds}
        meaning={defs[0]?.definition || basic?.meanings?.slice(0,2).join(", ") || ""}
        tones={Object.fromEntries(toneChars.map(ch=>[ch,charMap[ch].tone]))}/>

      {ps.status==="loading-detail" && !d && (
        <div style={{color:t.muted,fontSize:14,paddingTop:6,display:"flex",gap:10,alignItems:"center"}}><Dots/> Looking it up…</div>
      )}

      {d && <>
        {defs.length>3 && (
          <Sec label="More meanings">
            {defs.slice(3).map((m,i)=>(
              <div key={i} style={{fontSize:15,color:t.text2,lineHeight:1.6,marginBottom:6}}>
                {m.part_of_speech && <span className="ui" style={{color:t.gold,fontSize:12,marginRight:6}}>{m.part_of_speech}</span>}{m.definition}
              </div>
            ))}
          </Sec>
        )}
        {d.pronunciation_note && (
          <Sec label="Saying it">
            <div style={{fontSize:15, color:t.text2, lineHeight:1.65}}>{d.pronunciation_note}</div>
          </Sec>
        )}
        {d.example && (
          <Sec label="Example">
            <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
              <div style={{flex:1}}>
                <div className="zh" lang="zh-CN" style={{fontSize:18,marginBottom:3,color:t.text}}>{d.example.zh}</div>
                <div style={{fontSize:14,color:t.gold,marginBottom:3}}>{d.example.sounds_like||d.example.pinyin}</div>
                <div style={{fontSize:15,color:t.text2}}>{d.example.en}</div>
              </div>
              <SpeakButton text={d.example.zh} size={30} label="Play example sentence" />
            </div>
          </Sec>
        )}
        {(d.etymology || d.era) && (
          <Sec label="Origin">
            {d.etymology && <div style={{fontSize:15,color:t.text2,lineHeight:1.7}}>{d.etymology}</div>}
            {d.era && <div style={{fontSize:14,color:t.muted,lineHeight:1.6,marginTop:6}}>{d.era}</div>}
          </Sec>
        )}
        {d.components?.length>0 && (
          <Sec label="Parts">
            {d.components.map((c,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:12,background:t.bg,borderRadius:10,padding:"7px 11px",marginBottom:5}}>
                <span className="zh" lang="zh-CN" style={{fontSize:20,minWidth:24,color:t.text}}>{c.part}</span>
                <span style={{fontSize:14,color:t.gold,minWidth:46}}>{c.sounds_like||c.pinyin}</span>
                <span style={{fontSize:14,color:t.text2}}>{c.meaning}</span>
              </div>
            ))}
          </Sec>
        )}
        {d.compounds?.length>0 && (
          <Sec label="Words that use it">
            {d.compounds.slice(0,4).map((c,i)=>(
              <div key={i} style={{display:"flex",gap:10,alignItems:"baseline",padding:"6px 0",borderBottom:`1px solid ${t.border2}`}}>
                <span className="zh" lang="zh-CN" style={{fontSize:17,minWidth:44,color:t.text}}>{c.word}</span>
                <span style={{fontSize:14,color:t.gold,minWidth:56}}>{c.sounds_like||c.pinyin}</span>
                <span style={{fontSize:14,color:t.text2}}>{c.meaning}</span>
              </div>
            ))}
          </Sec>
        )}
        {d.stroke_count && (
          <div className="ui" style={{marginTop:12,fontSize:13,color:t.muted}}>{d.stroke_count} strokes</div>
        )}
      </>}
    </div>
  );
}
