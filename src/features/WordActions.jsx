// "Save" + "Write it" buttons for the breakdown panel (and dictionary entries).
import { useEffect, useState } from "react";
import { useT, isChinese } from "../shared.js";
import { useWordBank, saveWord, removeWord } from "./wordbank.js";
import WritePad from "./WritePad.jsx";
import { SpeakButton } from "../components.jsx";

const actionBtn = (t, active) => ({
  background: active ? t.goldBg : t.surface2,
  border: `1px solid ${active ? t.gold : t.border}`,
  color: active ? t.gold : t.text2,
  borderRadius: 10, padding: "8px 14px", fontSize: 14, cursor: "pointer", minHeight: 40,
});

// Save (and, unless write={false}, Write it) buttons.
export function WordActions({ zh, sounds, meaning, tones, source, write = true }) {
  const t = useT();
  const words = useWordBank();
  if (!zh || ![...zh].some(isChinese)) return null;
  const saved = words.some((w) => w.zh === zh);
  return (
    <div style={{ display: "flex", gap: 8, margin: "6px 0 10px" }}>
      <button style={actionBtn(t, saved)} aria-pressed={saved}
        onClick={() => saved ? removeWord(zh) : saveWord({ zh, sounds, meaning, tones, source })}
        title={saved ? "Remove from word bank" : "Save to word bank"}>
        {saved ? "★ Saved" : "☆ Save"}
      </button>
      {write && <WriteItButton zh={zh} sounds={sounds} meaning={meaning} tones={tones} />}
    </div>
  );
}

// Opens the stroke-by-stroke writing practice for a word.
export function WriteItButton({ zh, sounds, meaning, tones, label = "✍ Write it" }) {
  const t = useT();
  const [writing, setWriting] = useState(false);
  if (!zh || ![...zh].some(isChinese)) return null;
  return (
    <>
      <button style={actionBtn(t, false)} onClick={() => setWriting(true)}>{label}</button>
      {writing && (
        <Modal onClose={() => setWriting(false)}>
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            {sounds && <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, fontSize: 16, color: t.gold }}>{sounds}<SpeakButton text={zh} size={30} /></div>}
            {meaning && <div style={{ fontSize: 14, color: t.muted }}>{meaning}</div>}
          </div>
          <WritePad word={zh} tones={tones} mode="learn" />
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
    <div onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "#000a", zIndex: 9000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} className="fade-in"
        style={{ position: "relative", background: t.surface, border: `1px solid ${t.border}`, borderRadius: 14, padding: "20px 22px", maxWidth: "100%", maxHeight: "92vh", overflowY: "auto" }}>
        <button onClick={onClose} aria-label="Close"
          style={{ position: "absolute", top: 6, right: 8, background: "transparent", border: "none", color: t.muted, fontSize: 20, cursor: "pointer" }}>×</button>
        {children}
      </div>
    </div>
  );
}
