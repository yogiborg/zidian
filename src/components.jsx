// Shared UI: clickable word (SegSpan) and the breakdown panel (InfoPanel).
import { useState } from "react";
import { TC, useT, isChinese } from "./shared.js";
import { WordActions } from "./features/WordActions.jsx";

/* ── Small UI pieces ──────────────────────────────────────────────── */
export function Dots() {
  return <span style={{display:"inline-flex",gap:5,alignItems:"center"}}>
    <span className="dot"/><span className="dot"/><span className="dot"/>
  </span>;
}

export function Sec({label, children}) {
  const t = useT();
  return <div style={{marginTop:12,paddingTop:12,borderTop:`1px solid ${t.border}`}}>
    <div style={{fontSize:12,color:t.gold,fontWeight:600,marginBottom:6}}>{label}</div>
    {children}
  </div>;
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

export function SegSpan({ seg, charMap, showPinyin, showGloss, isActive, onClick }) {
  const t = useT();
  const [hov, setHov] = useState(false);
  const hasZh = seg.zh && [...seg.zh].some(isChinese);
  if (!hasZh) return <span className="zh" style={{color:t.text2, display:"inline-block", fontSize:20, lineHeight:1.35, padding:"2px 4px"}}>{seg.lead}{seg.zh}{seg.trail}</span>;
  const zhChars = [...seg.zh];
  // Build per-character colored spans for the Chinese text
  const firstCh = zhChars.find(isChinese);
  const firstCached = charMap[firstCh];
  const firstToneColor = firstCached ? (TC(t.dark)[firstCached.tone]||TC(t.dark)[0]) : t.muted;
  const activeBg = firstToneColor + "22";
  return (
    <span onClick={onClick} onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{
        display:"inline-flex", flexDirection:"column", alignItems:"center",
        cursor:"pointer", margin:"0 1px 4px", verticalAlign:"top", padding:"2px 4px", borderRadius:8,
        background: isActive?activeBg: hov?t.accentBg:"transparent",
        boxShadow: isActive ? `inset 0 -2px 0 ${firstToneColor}` : "none",
        transition:"all 0.1s",
      }}>
      <span className="zh" style={{fontSize:24, lineHeight:1.25, fontWeight:500, transition:"color 0.1s"}}>
        {seg.lead && <span style={{color:t.muted}}>{seg.lead}</span>}
        {zhChars.map((ch, ci) => {
          const cached = charMap[ch];
          const chColor = isChinese(ch) ? (cached ? TC(t.dark)[cached.tone]||TC(t.dark)[0] : t.text2) : t.fainter;
          const col = chColor;
          return <span key={ci} style={{color:col}}>{ch}</span>;
        })}
        {seg.trail && <span style={{color:t.muted}}>{seg.trail}</span>}
      </span>
      {showPinyin && (seg.sounds_like || seg.pinyin) && (
        <span style={{fontSize:14, color:isActive?firstToneColor:t.muted, lineHeight:1.35, marginTop:1, whiteSpace:"nowrap"}}>
          {seg.sounds_like || seg.pinyin}
        </span>
      )}
      {showGloss && seg.en_gloss && (
        <span style={{fontSize:13, color:t.faint, lineHeight:1.3, maxWidth:84, textAlign:"center", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>
          {seg.en_gloss}
        </span>
      )}

    </span>
  );
}

/* ── Info panel (sidebar for reader, overlay for paste) ──────────── */
export function InfoPanel({ ps, charMap, source, onClose }) {
  const t = useT();
  const basic = charMap[ps?.char];
  const toneColor = basic ? (TC(t.dark)[basic.tone]||TC(t.dark)[0]) : t.accent;

  if (!ps || ps.status==="idle") return (
    <div style={{textAlign:"center",padding:"32px 12px",color:t.muted,fontSize:15,lineHeight:1.8}}>
      <div style={{fontSize:26,color:t.faint,marginBottom:10}}>←</div>
      Click any word to explore it.
    </div>
  );

  return (
    <div>
      {onClose && (
        <button className="sheet-close" onClick={onClose} aria-label="Close"
          style={{position:"absolute",top:10,right:12,width:36,height:36,alignItems:"center",justifyContent:"center",background:t.surface2,border:`1px solid ${t.border}`,borderRadius:18,color:t.text2,fontSize:18,cursor:"pointer"}}>×</button>
      )}
      <div className="zh" style={{fontSize:ps.word?.length>1?44:60, fontWeight:600, lineHeight:1, marginBottom:4, textShadow:`0 0 22px ${toneColor}44`}}>
        {[...(ps.word||ps.char||"")].map((ch,i) => {
          const cc = charMap[ch];
          const col = isChinese(ch) ? (cc ? TC(t.dark)[cc.tone]||TC(t.dark)[0] : toneColor) : toneColor;
          return <span key={i} style={{color:col}}>{ch}</span>;
        })}
      </div>
      <div style={{fontSize:14, color:t.gold, marginBottom:8}}>
        {ps.segSounds || ps.segPinyin || basic?.pinyin || ""}
      </div>
      <WordActions zh={ps.word || ps.char} source={source}
        sounds={ps.segSounds || ps.detail?.sounds_like || ""}
        meaning={ps.detail?.definitions?.[0]?.definition || basic?.meanings?.slice(0,2).join(", ") || ""}
        tones={Object.fromEntries([...(ps.word||ps.char||"")].filter(ch=>charMap[ch]).map(ch=>[ch,charMap[ch].tone]))}/>

      {ps.status==="loading-detail" && !ps.detail && (
        <div style={{color:t.faint,fontSize:14,paddingTop:6}}><Dots/></div>
      )}

      {ps.detail && <>
        {ps.detail.sounds_like && (
          <div style={{fontSize:14, color:t.text2, marginBottom:4}}>
            "{ps.detail.sounds_like}"
          </div>
        )}
        {ps.detail.pronunciation_note && (
          <div style={{fontSize:14, color:t.text3, marginBottom:8, lineHeight:1.6}}>
            {ps.detail.pronunciation_note}
          </div>
        )}
        {ps.detail.era && (
          <div style={{fontSize:13, color:t.muted, marginBottom:10}}>
            {ps.detail.era}
          </div>
        )}
        {ps.detail.definitions?.length>0 && (
          <Sec label="Definitions">
            {ps.detail.definitions.map((m,i)=>(
              <div key={i} style={{marginBottom:9,paddingBottom:9,borderBottom:`1px solid ${t.surface2}`}}>
                <span style={{display:"inline-block",background:t.goldBg,borderRadius:8,color:t.gold,fontSize:12,padding:"2px 6px",marginRight:7}}>{m.part_of_speech}</span>
                <span style={{fontSize:15,color:t.text2,lineHeight:1.6}}>{m.definition}</span>
              </div>
            ))}
          </Sec>
        )}
        {ps.detail.etymology && (
          <Sec label="Origin">
            <div style={{fontSize:14,color:t.text3,lineHeight:1.8}}>{ps.detail.etymology}</div>
          </Sec>
        )}
        {ps.detail.components?.length>0 && (
          <Sec label="Components">
            {ps.detail.components.map((c,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:10,background:t.bg,borderRadius:8,padding:"5px 9px",marginBottom:4}}>
                <span style={{fontSize:18,minWidth:22,color:t.text}}>{c.part}</span>
                <span style={{fontSize:13,color:t.faint,minWidth:46}}>{c.sounds_like||c.pinyin}</span>
                <span style={{fontSize:14,color:t.muted}}>{c.meaning}</span>
              </div>
            ))}
          </Sec>
        )}
        {ps.detail.compounds?.length>0 && (
          <Sec label="Common Compounds">
            {ps.detail.compounds.slice(0,4).map((c,i)=>(
              <div key={i} style={{display:"flex",gap:8,alignItems:"baseline",padding:"5px 0",borderBottom:`1px solid ${t.surface2}`}}>
                <span style={{fontSize:15,minWidth:38,color:t.text}}>{c.word}</span>
                <span style={{fontSize:13,color:t.faint,minWidth:50}}>{c.sounds_like||c.pinyin}</span>
                <span style={{fontSize:14,color:t.muted}}>{c.meaning}</span>
              </div>
            ))}
          </Sec>
        )}
        {ps.detail.example && (
          <Sec label="Example">
            <div style={{fontSize:15,marginBottom:2,color:t.text}}>{ps.detail.example.zh}</div>
            <div style={{fontSize:13,color:t.faint,marginBottom:2}}>{ps.detail.example.sounds_like||ps.detail.example.pinyin}</div>
            <div style={{fontSize:14,color:t.muted}}>{ps.detail.example.en}</div>
          </Sec>
        )}
        {ps.detail.stroke_count && (
          <div style={{marginTop:10,fontSize:12,color:t.fainter}}>{ps.detail.stroke_count} strokes</div>
        )}
      </>}
    </div>
  );
}
