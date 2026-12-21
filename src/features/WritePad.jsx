// Stroke-order animation + tracing for one word, character by character (hanzi-writer).
// mode "learn":    shows the character, animates it, then you trace over it.
// mode "practice": blank grid, you write from memory; "Hint" shows the outline.
import { useEffect, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import { TC, useT, isChinese } from "../shared.js";

export default function WritePad({ word, tones = {}, mode = "learn", onFinish }) {
  const t = useT();
  const chars = [...word].filter(isChinese);
  const [idx, setIdx] = useState(0);
  const [status, setStatus] = useState("loading"); // loading | animating | writing | done | error
  const [mistakes, setMistakes] = useState(0);     // whole word
  const [charMistakes, setCharMistakes] = useState(0);
  const [run, setRun] = useState(0);               // bump to restart from scratch
  const box = useRef(null);
  const writer = useRef(null);
  const total = useRef(0);
  const size = Math.min(260, (typeof window !== "undefined" ? window.innerWidth : 400) - 80);

  const ch = chars[idx];
  const color = TC(t.dark)[tones[ch]] || t.text;

  const startQuiz = () => {
    const w = writer.current;
    if (!w) return;
    setStatus("writing");
    setCharMistakes(0);
    w.quiz({
      showHintAfterMisses: 3,
      onMistake: () => { setCharMistakes((m) => m + 1); setMistakes((m) => m + 1); total.current += 1; },
      onComplete: () => {
        if (idx + 1 < chars.length) {
          setTimeout(() => setIdx((i) => i + 1), 600);
        } else {
          setStatus("done");
          onFinish?.(total.current);
        }
      },
    });
  };

  const animate = () => {
    const w = writer.current;
    if (!w) return;
    w.cancelQuiz();
    w.showCharacter();
    setStatus("animating");
    w.animateCharacter({ onComplete: () => { if (mode === "learn") w.hideCharacter(); startQuiz(); } });
  };

  useEffect(() => {
    if (!box.current || !ch) return;
    box.current.innerHTML = "";
    setStatus("loading");
    let cancelled = false;
    const w = HanziWriter.create(box.current, ch, {
      width: size, height: size, padding: 12,
      showCharacter: false,
      showOutline: mode === "learn",
      strokeColor: color,
      radicalColor: null,
      outlineColor: t.surface2,
      drawingColor: t.text,
      highlightColor: t.gold,
      drawingWidth: 14,
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 180,
      onLoadCharDataSuccess: () => {
        if (cancelled) return;
        if (mode === "learn") animate(); else startQuiz();
      },
      onLoadCharDataError: () => { if (!cancelled) setStatus("error"); },
    });
    writer.current = w;
    return () => { cancelled = true; try { w.cancelQuiz(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, idx, mode, t.dark, run]);

  // Reset when a new word comes in.
  useEffect(() => { setIdx(0); setMistakes(0); total.current = 0; }, [word, mode]);

  if (!chars.length) return null;

  const btn = {
    background: t.surface2, border: `1px solid ${t.border}`, borderRadius: 8, color: t.text2,
    padding: "6px 12px", fontSize: 14, cursor: "pointer", fontFamily: "inherit",
  };
  const grid = t.border;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      {chars.length > 1 && (
        <div style={{ display: "flex", gap: 6, fontSize: 22 }}>
          {chars.map((c, i) => (
            <span key={i} onClick={() => setIdx(i)}
              style={{ cursor: "pointer", padding: "0 4px", borderBottom: `2px solid ${i === idx ? t.accent : "transparent"}`,
                color: mode === "practice" && i >= idx && status !== "done" ? t.fainter : (TC(t.dark)[tones[c]] || t.text) }}>
              {mode === "practice" && i >= idx && status !== "done" ? "□" : c}
            </span>
          ))}
        </div>
      )}

      {/* 米字格 practice grid behind the writing area */}
      <div style={{ position: "relative", width: size, height: size, background: t.bg, border: `1px solid ${t.border}`, borderRadius: 10, touchAction: "none" }}>
        <svg width={size} height={size} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <g stroke={grid} strokeDasharray="4 4" strokeWidth="1">
            <line x1="0" y1="0" x2={size} y2={size} />
            <line x1={size} y1="0" x2="0" y2={size} />
            <line x1={size / 2} y1="0" x2={size / 2} y2={size} />
            <line x1="0" y1={size / 2} x2={size} y2={size / 2} />
          </g>
        </svg>
        <div ref={box} style={{ position: "absolute", inset: 0 }} />
        {status === "error" && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: t.muted, fontSize: 14, textAlign: "center", padding: 20 }}>
            No stroke data for {ch}.
          </div>
        )}
      </div>

      <div style={{ fontSize: 14, color: t.muted, minHeight: 18 }}>
        {status === "loading" && "Loading strokes…"}
        {status === "animating" && "Watch the stroke order…"}
        {status === "writing" && (mode === "learn" ? "Now trace it" : "Write it from memory") + (charMistakes ? ` · ${charMistakes} miss${charMistakes > 1 ? "es" : ""}` : "")}
        {status === "done" && <span style={{ color: t.gold }}>✓ Done{mistakes ? ` · ${mistakes} mistake${mistakes > 1 ? "s" : ""}` : " · perfect!"}</span>}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        <button style={btn} onClick={animate}>▶ Show strokes</button>
        {mode === "practice" && status === "writing" && (
          <button style={btn} onClick={() => writer.current?.showOutline()}>Hint</button>
        )}
        {status === "done" && (
          <button style={btn} onClick={() => { total.current = 0; setMistakes(0); setIdx(0); setRun((r) => r + 1); }}>↺ Again</button>
        )}
      </div>
    </div>
  );
}
