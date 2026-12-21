// Shared UI: clickable word (SegSpan) and the breakdown panel (InfoPanel).
import { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { TC, useT, isChinese, canSpeak, speak } from "./shared.js";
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
    <div style={{fontSize:9,letterSpacing:"0.2em",color:t.gold,textTransform:"uppercase",marginBottom:6,fontFamily:"monospace"}}>{label}</div>
    {children}
  </div>;
}

/* ── Word span ────────────────────────────────────────────────────── */
export function SegSpan({ seg, charMap, showPinyin, showGloss, isActive, onClick }) {
  const t = useT();
  const [hov, setHov] = useState(false);
  const hasZh = seg.zh && [...seg.zh].some(isChinese);
  if (!hasZh) return <span style={{color:t.fainter, display:"inline-block"}}>{seg.zh}</span>;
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
        cursor:"pointer", margin:"0 2px", verticalAlign:"top", padding:"1px 3px", borderRadius:3,
        background: isActive?activeBg: hov?t.accentBg:"transparent",
        borderBottom:`2px solid ${isActive?firstToneColor: hov?t.accentBorder:"transparent"}`,
        transition:"all 0.1s",
      }}>
      <span style={{fontSize:20, lineHeight:1.2, transition:"color 0.1s"}}>
        {zhChars.map((ch, ci) => {
          const cached = charMap[ch];
          const chColor = isChinese(ch) ? (cached ? TC(t.dark)[cached.tone]||TC(t.dark)[0] : t.text2) : t.fainter;
          const col = hov && !isActive ? t.text : chColor;
          return <span key={ci} style={{color:col}}>{ch}</span>;
        })}
      </span>
      {showPinyin && (seg.sounds_like || seg.pinyin) && (
        <span style={{fontSize:10, color:isActive?firstToneColor:t.faint, lineHeight:1.3, fontFamily:"monospace"}}>
          {seg.sounds_like || seg.pinyin}
        </span>
      )}
      {showGloss && seg.en_gloss && (
        <span style={{fontSize:9, color:t.fainter, lineHeight:1.2, maxWidth:64, textAlign:"center", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis"}}>
          {seg.en_gloss}
        </span>
      )}

    </span>
  );
}

/* ── Info panel (sidebar for reader, overlay for paste) ──────────── */
/* ── Listen button (device voice) ─────────────────────────────────── */
export function SpeakButton({ text, label }) {
  const t = useT();
  if (!canSpeak || !text) return null;
  return (
    <button onClick={(e) => { e.stopPropagation(); speak(text); }} aria-label={label || `Play ${text}`} title="Listen"
      style={{ background: t.surface2, border: `1px solid ${t.border}`, color: t.text2, borderRadius: 8, padding: "3px 9px", fontSize: 13, cursor: "pointer", lineHeight: 1.4 }}>🔊</button>
  );
}

/* ── Stroke animation: each character draws itself on a loop ──────── */
function StrokeChar({ ch, size, color }) {
  const t = useT();
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    box.current.innerHTML = "";
    setFailed(false);
    let gone = false;
    let w;
    try {
      w = HanziWriter.create(box.current, ch, {
        width: size, height: size, padding: 6, showCharacter: false, showOutline: true,
        strokeColor: color, outlineColor: t.surface2, radicalColor: null,
        strokeAnimationSpeed: 1, delayBetweenStrokes: 250, delayBetweenLoops: 1600,
        onLoadCharDataSuccess: () => { if (!gone) w.loopCharacterAnimation(); },
        onLoadCharDataError: () => { if (!gone) setFailed(true); },
      });
    } catch { setFailed(true); }
    return () => { gone = true; try { w?.pauseAnimation(); } catch {} };
  }, [ch, size, color, t.surface2]);
  return (
    <div style={{ position: "relative", width: size, height: size, borderRadius: 6, background: t.bg, border: `1px solid ${t.border}` }}>
      <div ref={box} role="img" aria-label={`How to write ${ch}`} />
      {failed && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: size * 0.7, color }}>{ch}</div>}
    </div>
  );
}

export function StrokeAnimation({ word, charMap = {} }) {
  const t = useT();
  const chars = [...(word || "")].filter(isChinese);
  if (!chars.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {chars.map((ch, i) => {
        const c = charMap[ch];
        return <StrokeChar key={ch + i} ch={ch} size={chars.length > 2 ? 64 : 80} color={c ? (TC(t.dark)[c.tone] || t.text) : t.text} />;
      })}
    </div>
  );
}

export function InfoPanel({ ps, charMap, source }) {
  const t = useT();
  const basic = charMap[ps?.char];
  const toneColor = basic ? (TC(t.dark)[basic.tone]||TC(t.dark)[0]) : t.accent;

  if (!ps || ps.status==="idle") return (
    <div style={{textAlign:"center",padding:"32px 12px",color:t.fainter,fontSize:13,lineHeight:1.8}}>
      <div style={{fontSize:26,color:t.ghost,marginBottom:10}}>←</div>
      Click any word to explore it.
    </div>
  );

  return (
    <div>
      <div style={{fontSize:ps.word?.length>1?42:56, fontWeight:"bold", lineHeight:1, marginBottom:4, textShadow:`0 0 22px ${toneColor}44`}}>
        {[...(ps.word||ps.char||"")].map((ch,i) => {
          const cc = charMap[ch];
          const col = isChinese(ch) ? (cc ? TC(t.dark)[cc.tone]||TC(t.dark)[0] : toneColor) : toneColor;
          return <span key={i} style={{color:col}}>{ch}</span>;
        })}
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
        <span style={{fontSize:14, color:t.gold, fontFamily:"monospace"}}>{ps.segSounds || ps.detail?.sounds_like || ps.segPinyin || basic?.pinyin || ""}</span>
        <SpeakButton text={ps.word || ps.char} />
      </div>
      <WordActions zh={ps.word || ps.char} source={source} write={false}
        sounds={ps.segSounds || ps.detail?.sounds_like || ""}
        meaning={ps.detail?.definitions?.[0]?.definition || basic?.meanings?.slice(0,2).join(", ") || ""}
        tones={Object.fromEntries([...(ps.word||ps.char||"")].filter(ch=>charMap[ch]).map(ch=>[ch,charMap[ch].tone]))}/>

      {ps.status==="loading-detail" && !ps.detail && (
        <div style={{color:t.faint,fontSize:12,paddingTop:6}}><Dots/></div>
      )}

      {ps.detail && <>
        {ps.detail.components?.length>0 && (
          <Sec label="Parts">
            {ps.detail.components.map((c,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:10,background:t.bg,borderRadius:4,padding:"5px 9px",marginBottom:4}}>
                <span style={{fontSize:18,minWidth:22,color:t.text}}>{c.part}</span>
                <span style={{fontSize:11,color:t.faint,fontFamily:"monospace",minWidth:46}}>{c.sounds_like||c.pinyin}</span>
                <span style={{fontSize:12,color:t.muted}}>{c.meaning}</span>
              </div>
            ))}
          </Sec>
        )}
        {ps.detail.definitions?.length>0 && (
          <Sec label="Definitions">
            {ps.detail.definitions.map((m,i)=>(
              <div key={i} style={{marginBottom:9,paddingBottom:9,borderBottom:`1px solid ${t.surface2}`}}>
                <span style={{display:"inline-block",background:t.goldBg,borderRadius:3,color:t.gold,fontSize:10,padding:"2px 6px",marginRight:7,fontFamily:"monospace"}}>{m.part_of_speech}</span>
                <span style={{fontSize:13,color:t.text2,lineHeight:1.6}}>{m.definition}</span>
              </div>
            ))}
          </Sec>
        )}
        {ps.detail.time_period?.length>0 && (
          <Sec label="Time Period">
            {ps.detail.time_period.filter(x=>x?.when).map((x,i)=>(
              <div key={i} style={{marginBottom:8}}>
                <span style={{display:"inline-block",background:t.goldBg,borderRadius:3,color:t.gold,fontSize:10,padding:"2px 6px",marginRight:7,fontFamily:"monospace"}}>{x.when}</span>
                <span style={{fontSize:12,color:t.text2,lineHeight:1.6}}>{x.what}</span>
                {x.phrase && <div style={{fontSize:12,color:t.muted,marginTop:2}}><span style={{color:t.text,fontSize:14}}>{x.phrase}</span>{x.phrase_en && <> · {x.phrase_en}</>}</div>}
              </div>
            ))}
          </Sec>
        )}
      </>}
      {[...(ps.word||ps.char||"")].some(isChinese) && (
        <Sec label="Strokes">
          <StrokeAnimation word={ps.word || ps.char} charMap={charMap} />
        </Sec>
      )}
    </div>
  );
}
