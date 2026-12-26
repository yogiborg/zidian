// "Practise writing" button: opens the stroke-by-stroke writing pad for a word.
// (There's no Save button: every word you open is remembered automatically.)
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useT, isChinese, pill } from "../shared.js";
import WritePad from "./WritePad.jsx";
import { Pen, Close } from "../icons.jsx";

export function WordActions({ zh, sounds, meaning, tones }) {
  const t = useT();
  const [writing, setWriting] = useState(false);
  if (!zh || ![...zh].some(isChinese)) return null;
  return (
    <>
      <button style={{ ...pill(t, { size: "sm" }), display: "inline-flex", alignItems: "center", gap: 8, paddingLeft: 4 }} onClick={() => setWriting(true)}>
        <Pen size={17} /> Practise writing
      </button>
      {writing && (
        <Modal onClose={() => setWriting(false)}>
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            {sounds && <div style={{ fontSize: 17, color: t.gold }}>{sounds}</div>}
            {meaning && <div style={{ fontSize: 15, color: t.muted }}>{meaning}</div>}
          </div>
          <WritePad word={zh} tones={tones || {}} mode="learn" />
        </Modal>
      )}
    </>
  );
}

export function Modal({ onClose, children }) {
  const t = useT();
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    createPortal(
    <div onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "#000a", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} className="fade-in"
        style={{ position: "relative", background: t.surface, border: `1px solid ${t.border2}`, borderRadius: 18, padding: "24px 24px", maxWidth: "100%", maxHeight: "92vh", overflowY: "auto" }}>
        <button onClick={onClose} aria-label="Close"
          style={{ position: "absolute", top: 8, right: 8, display: "grid", placeItems: "center", width: 36, height: 36, background: "transparent", border: "none", borderRadius: 18, color: t.muted, cursor: "pointer" }}><Close size={20} /></button>
        {children}
      </div>
    </div>,
      document.body)
  );
}
