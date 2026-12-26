// Shared UI: clickable word (SegSpan), the word panel (InfoPanel), and WordPane, which shows
// the panel beside the text on desktop and as a small bottom bar ("peek") on phones.
import { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { useT, isChinese, canSpeak, speak, pill } from "./shared.js";
import { Modal } from "./features/WordActions.jsx";
import WritePad from "./features/WritePad.jsx";
import { Speaker, Close, ChevronUp, Pen } from "./icons.jsx";

/* ── Small UI pieces ──────────────────────────────────────────────── */
export function Dots() {
  return <span style={{display:"inline-flex",gap:5,alignItems:"center"}}>
    <span className="dot"/><span className="dot"/><span className="dot"/>
  </span>;
}

export function Sec({label, children}) {
  const t = useT();
  return <div style={{marginTop:16,paddingTop:16,borderTop:`1px solid ${t.border2}`}}>
    <div style={{fontSize:13,letterSpacing:"0.14em",color:t.gold,textTransform:"uppercase",fontWeight:700,marginBottom:8}}>{label}</div>
    {children}
  </div>;
}

// Phones get the bottom bar; wider screens get the side panel.
export function usePhone() {
  const q = "(max-width: 700px)";
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setPhone(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

/* ── Word span ────────────────────────────────────────────────────── */
// The word you tapped last, so the phone bar can keep exactly that one in view.
let lastTapped = null;

export function SegSpan({ seg, showPinyin, showGloss, isActive, onClick }) {
  const t = useT();
  const [hov, setHov] = useState(false);
  const hasZh = seg.zh && [...seg.zh].some(isChinese);
  if (!hasZh) return <span style={{color:t.fainter, display:"inline-block"}}>{seg.zh}</span>;
  return (
    <span data-active={isActive ? "true" : undefined}
      onClick={(e) => { lastTapped = e.currentTarget; onClick?.(); }}
      onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)}
      style={{
        display:"inline-flex", flexDirection:"column", alignItems:"center",
        cursor:"pointer", margin:"0 3px 10px", verticalAlign:"top", padding:"3px 6px", borderRadius:8,
        background: isActive ? t.accent + "22" : hov ? t.surface2 : "transparent",
        borderBottom:`2px solid ${isActive ? t.accent : "transparent"}`,
        transition:"background .1s",
      }}>
      <span style={{fontSize:30, lineHeight:1.25, color:isActive ? t.accent : t.text}}>{seg.zh}</span>
      {showPinyin && (seg.sounds_like || seg.pinyin) && (
        <span style={{fontSize:15, color:isActive?t.accent:t.text2, lineHeight:1.3, marginTop:2, whiteSpace:"nowrap"}}>
          {seg.sounds_like || seg.pinyin}
        </span>
      )}
      {showGloss && seg.en_gloss && (
        <span style={{fontSize:14, color:t.text3, lineHeight:1.3, marginTop:2, maxWidth:110, textAlign:"center", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical", overflow:"hidden"}}>
          {seg.en_gloss}
        </span>
      )}
    </span>
  );
}

/* ── Listen button (device voice) ─────────────────────────────────── */
export function SpeakButton({ text, label }) {
  const t = useT();
  if (!canSpeak || !text) return null;
  return (
    <button onClick={(e) => { e.stopPropagation(); speak(text); }} aria-label={label || `Play ${text}`} title="Listen"
      style={{ ...pill(t, { size: "sm" }), padding: "6px 10px", color: t.text2 }}><Speaker /></button>
  );
}

/* ── Stroke animation: each character draws itself on a loop ──────── */
function StrokeChar({ ch, size, color, onOpen }) {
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
    <button onClick={onOpen} aria-label={`Practise writing ${ch}`} title="Tap to practise writing"
      style={{ position: "relative", width: size, height: size, padding: 0, borderRadius: 10, background: t.bg, border: `1.5px solid ${t.border2}`, cursor: onOpen ? "pointer" : "default", display: "block" }}>
      <div ref={box} aria-hidden="true" style={{ pointerEvents: "none" }} />
      {failed && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: size * 0.7, color }}>{ch}</div>}
      {onOpen && <span aria-hidden="true" style={{ position: "absolute", right: 5, bottom: 4, color: t.muted, lineHeight: 0 }}><Pen size={13} /></span>}
    </button>
  );
}

export function StrokeAnimation({ word, onOpen }) {
  const t = useT();
  const chars = [...(word || "")].filter(isChinese);
  if (!chars.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {chars.map((ch, i) => <StrokeChar key={ch + i} ch={ch} size={chars.length > 2 ? 64 : 80} color={t.accent} onOpen={onOpen} />)}
    </div>
  );
}

/* ── Word panel ───────────────────────────────────────────────────── */
// peek = phone bar: just the word, its sound and main meaning.
export function InfoPanel({ ps, charMap, source, onClose, peek = false, onExpand }) {
  const t = useT();
  const [writing, setWriting] = useState(false);
  if (!ps || ps.status==="idle") return null;
  const word = ps.word || ps.char || "";
  const basic = charMap[ps.char];
  const d = ps.detail;
  const sounds = ps.segSounds || d?.sounds_like || ps.segPinyin || basic?.pinyin || "";
  const meaning = d?.definitions?.[0]?.definition || basic?.meanings?.slice(0,2).join(", ") || "";

  const top = (
    <>
      {onClose && (
        <button onClick={onClose} aria-label="Close" title="Close"
          style={{position:"absolute",top:12,right:12,display:"grid",placeItems:"center",width:36,height:36,background:"transparent",border:"none",borderRadius:18,color:t.muted,cursor:"pointer"}}><Close size={20}/></button>
      )}
      <div style={{display:"flex",alignItems:"center",gap:12,paddingRight:40}}>
        <div style={{fontSize:peek?36:(word.length>1?44:56), fontWeight:700, lineHeight:1.1, color:t.text}}>{word}</div>
        <SpeakButton text={word} />
      </div>
      <div style={{fontSize:peek?18:20, color:t.gold, marginTop:4}}>{sounds}</div>
      {peek && (
        <button onClick={onExpand} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,width:"100%",textAlign:"left",background:"none",border:"none",padding:"6px 0 0",cursor:"pointer",color:t.text2,fontSize:16}}>
          <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{meaning || (ps.status==="loading-detail" ? "Looking it up…" : "")}</span>
          <span style={{display:"flex",alignItems:"center",gap:4,color:t.muted,fontSize:14,flexShrink:0}}>Details <ChevronUp size={16}/></span>
        </button>
      )}
    </>
  );
  if (peek) return <div>{top}</div>;

  return (
    <div>
      {top}
      {ps.status==="loading-detail" && !d && (
        <div style={{color:t.faint,fontSize:15,paddingTop:12}}><Dots/></div>
      )}

      {d && <>
        {d.components?.length>0 && (
          <Sec label="Parts">
            {d.components.map((c,i)=>(
              <div key={i} style={{display:"flex",alignItems:"baseline",gap:12,padding:"6px 0"}}>
                <span style={{fontSize:22,minWidth:26,color:t.text}}>{c.part}</span>
                <span style={{fontSize:15,color:t.gold,minWidth:46}}>{c.sounds_like||c.pinyin}</span>
                <span style={{fontSize:15,color:t.text2}}>{c.meaning}</span>
              </div>
            ))}
          </Sec>
        )}
        {d.definitions?.length>0 && (
          <Sec label="Definitions">
            {d.definitions.map((m,i)=>(
              <div key={i} style={{marginBottom:10}}>
                {m.part_of_speech && <span style={{display:"inline-block",background:t.goldBg,color:t.gold,borderRadius:999,fontSize:13,fontWeight:700,padding:"2px 10px",marginBottom:4}}>{m.part_of_speech}</span>}
                <div style={{fontSize:16,color:i===0?t.text:t.text2,lineHeight:1.5}}>{m.definition}</div>
              </div>
            ))}
          </Sec>
        )}
        {d.time_period?.length>0 && (
          <Sec label="Time Period">
            {d.time_period.filter(x=>x?.when).map((x,i)=>(
              <div key={i} style={{marginBottom:10}}>
                <div style={{fontSize:15,lineHeight:1.6}}><span style={{display:"inline-block",background:t.goldBg,color:t.gold,borderRadius:999,fontSize:13,fontWeight:700,padding:"2px 10px",marginRight:8}}>{x.when}</span><span style={{color:t.text2}}>{x.what}</span></div>
                {x.phrase && <div style={{fontSize:15,color:t.muted,marginTop:2}}><span style={{color:t.text,fontSize:16}}>{x.phrase}</span>{x.phrase_en && <> · {x.phrase_en}</>}</div>}
              </div>
            ))}
          </Sec>
        )}
      </>}
      {[...word].some(isChinese) && (
        <Sec label="Strokes">
          <StrokeAnimation word={word} onOpen={() => setWriting(true)} />
        </Sec>
      )}
      {writing && (
        <Modal onClose={() => setWriting(false)}>
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            {sounds && <div style={{ fontSize: 17, color: t.gold }}>{sounds}</div>}
            {meaning && <div style={{ fontSize: 15, color: t.muted }}>{meaning}</div>}
          </div>
          <WritePad word={word} tones={{}} mode="learn" />
        </Modal>
      )}
    </div>
  );
}

/* ── Word pane: side panel (desktop) or bottom bar (phone) ─────────── */
// Nothing shows until a word is tapped. On phones the bar is small so the passage stays
// visible; the tapped word is scrolled to sit just above it. Tap "Details" (or swipe up) to
// expand, swipe down to shrink or close.
export function WordPane({ ps, charMap, source, onClose }) {
  const t = useT();
  const phone = usePhone();
  const [expanded, setExpanded] = useState(false);
  const [h, setH] = useState(0);
  const sheet = useRef(null);
  const touchY = useRef(null);
  const open = ps && ps.status !== "idle";

  useEffect(() => { setExpanded(false); }, [ps?.word]);

  // Measure the bar (it grows a little once the meaning arrives).
  useEffect(() => {
    if (!phone || !open || !sheet.current) return;
    const ro = new ResizeObserver(() => setH(sheet.current?.getBoundingClientRect().height || 0));
    ro.observe(sheet.current);
    return () => ro.disconnect();
  }, [phone, open]);

  // Keep the tapped word visible just above the bar.
  useEffect(() => {
    if (!phone || !open || expanded || !h) return;
    const el = lastTapped?.isConnected && lastTapped.dataset.active === "true" ? lastTapped : document.querySelector('[data-active="true"]');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const limit = window.innerHeight - h - 16;
    if (r.bottom > limit) window.scrollBy({ top: r.bottom - limit, behavior: "smooth" });
    else if (r.top < 8) window.scrollBy({ top: r.top - 24, behavior: "smooth" });
  }, [phone, open, ps?.word, h, expanded]);

  if (!open) return null;
  if (!phone) return (
    <div className="info-pane fade-in" style={{position:"sticky"}}>
      <InfoPanel ps={ps} charMap={charMap} source={source} onClose={onClose} />
    </div>
  );

  const onTouchStart = (e) => { touchY.current = e.touches[0].clientY; };
  const onTouchEnd = (e) => {
    if (touchY.current == null) return;
    const dy = e.changedTouches[0].clientY - touchY.current;
    touchY.current = null;
    if (dy < -40) setExpanded(true);
    else if (dy > 50) { if (expanded) setExpanded(false); else onClose?.(); }
  };

  return (
    <>
      {/* Space at the bottom of the page so the last lines can scroll above the bar */}
      <div aria-hidden="true" style={{height: expanded ? 0 : h + 8}} />
      <div ref={sheet} role="dialog" aria-label="Word details"
        style={{position:"fixed",left:0,right:0,bottom:0,zIndex:60,background:t.surface,borderTop:`1px solid ${t.border}`,
          borderRadius:"20px 20px 0 0",boxShadow:"0 -10px 30px #0007",padding:"0 18px calc(16px + env(safe-area-inset-bottom))",
          maxHeight: expanded ? "80vh" : "none", overflowY: expanded ? "auto" : "hidden", animation:"sheetUp .2s ease both"}}>
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} onClick={() => setExpanded((x) => !x)}
          style={{position:"sticky",top:0,background:t.surface,padding:"10px 0 8px",cursor:"pointer",zIndex:1}}>
          <div style={{width:40,height:4,borderRadius:4,background:t.border,margin:"0 auto"}} />
        </div>
        <div onTouchStart={expanded ? undefined : onTouchStart} onTouchEnd={expanded ? undefined : onTouchEnd} style={{position:"relative"}}>
          <InfoPanel ps={ps} charMap={charMap} source={source} onClose={onClose} peek={!expanded} onExpand={() => setExpanded(true)} />
        </div>
      </div>
    </>
  );
}
