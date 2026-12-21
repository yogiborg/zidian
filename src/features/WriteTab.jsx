// 写 Write tab: your saved words, plus writing practice from memory.
import { useState } from "react";
import { TC, useT, isChinese } from "../shared.js";
import { useWordBank, removeWord, recordPractice, practiceOrder } from "./wordbank.js";
import WritePad from "./WritePad.jsx";
import { Modal } from "./WordActions.jsx";
import { SpeakButton } from "../components.jsx";

const SOURCE_LABEL = { reader: "Reader", text: "Text", dict: "Dictionary", journey: "Journey", chat: "Chat" };

function ToneWord({ zh, tones = {}, size = 22 }) {
  const t = useT();
  return (
    <span className="zh" lang="zh-CN" style={{ fontSize: size, lineHeight: 1.2 }}>
      {[...zh].map((c, i) => (
        <span key={i} style={{ color: isChinese(c) ? (t.tones ? (TC(t.dark)[tones[c]] || t.text) : t.text) : t.fainter }}>{c}</span>
      ))}
    </span>
  );
}

export default function WriteTab() {
  const t = useT();
  const words = useWordBank();
  const [query, setQuery] = useState("");
  const [learn, setLearn] = useState(null);        // word being shown in the "Write it" popup
  const [session, setSession] = useState(null);    // { queue, i, results }

  const card = { background: t.surface, border: `1px solid ${t.border}`, borderRadius: 14, padding: "16px 18px" };
  const btn = { background: t.btn, border: "none", color: t.btnText, borderRadius: 8, padding: "8px 16px", fontSize: 15, cursor: "pointer", fontFamily: "inherit" };
  const ghost = { background: t.surface2, border: `1px solid ${t.border}`, color: t.text2, borderRadius: 8, padding: "6px 12px", fontSize: 14, cursor: "pointer", fontFamily: "inherit" };

  /* ── practice session ── */
  if (session) {
    const { queue, i, results } = session;
    if (i >= queue.length) {
      const perfect = results.filter((r) => r.mistakes === 0).length;
      return (
        <div style={{ ...card, maxWidth: 520, margin: "0 auto", textAlign: "center" }} className="fade-in">
          <div style={{ fontSize: 34, color: t.accent, marginBottom: 6 }}>完</div>
          <div style={{ color: t.text, marginBottom: 4 }}>Practice done</div>
          <div style={{ color: t.muted, fontSize: 15, marginBottom: 16 }}>{perfect} of {results.length} written with no mistakes</div>
          <div style={{ textAlign: "left", marginBottom: 16 }}>
            {results.map((r) => (
              <div key={r.zh} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${t.surface2}` }}>
                <ToneWord zh={r.zh} tones={r.tones} size={18} />
                <span style={{ fontSize: 14, color: r.mistakes ? t.accent : t.gold }}>{r.mistakes ? `${r.mistakes} mistake${r.mistakes > 1 ? "s" : ""}` : "✓"}</span>
              </div>
            ))}
          </div>
          <button style={btn} onClick={() => setSession(null)}>Back to word bank</button>
        </div>
      );
    }
    const w = queue[i];
    const finished = results.length > i;
    return (
      <div style={{ ...card, maxWidth: 520, margin: "0 auto" }} className="fade-in">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <span style={{ fontSize: 13, color: t.muted }}>{i + 1} / {queue.length}</span>
          <button style={ghost} onClick={() => setSession(null)}>Stop</button>
        </div>
        <div style={{ textAlign: "center", marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10 }}><span style={{ fontSize: 20, color: t.gold }}>{w.sounds || "—"}</span><SpeakButton text={w.zh} size={32} /></div>
          <div style={{ fontSize: 15, color: t.muted }}>{w.meaning}</div>
        </div>
        <WritePad key={w.zh + i} word={w.zh} tones={w.tones} mode="practice"
          onFinish={(mistakes) => {
            recordPractice(w.zh, mistakes);
            setSession((s) => ({ ...s, results: [...s.results, { zh: w.zh, tones: w.tones, mistakes }] }));
          }} />
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 14 }}>
          {finished
            ? <button style={btn} onClick={() => setSession((s) => ({ ...s, i: s.i + 1 }))}>{i + 1 < queue.length ? "Next →" : "Finish"}</button>
            : <button style={ghost} onClick={() => {
                recordPractice(w.zh, 5);
                setSession((s) => ({ ...s, i: s.i + 1, results: [...s.results, { zh: w.zh, tones: w.tones, mistakes: 5 }] }));
              }}>Skip (counts as hard)</button>}
        </div>
      </div>
    );
  }

  /* ── word bank list ── */
  const q = query.trim().toLowerCase();
  const shown = words.filter((w) => !q || w.zh.includes(q) || (w.sounds || "").toLowerCase().includes(q) || (w.meaning || "").toLowerCase().includes(q));
  const startPractice = (n) => setSession({ queue: practiceOrder(words).slice(0, n), i: 0, results: [] });

  return (
    <div className="fade-in" style={{ maxWidth: 820, margin: "0 auto" }}>
      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search saved words…"
          style={{ flex: "1 1 200px", background: t.inputBg, border: `1px solid ${t.border}`, borderRadius: 8, color: t.text, padding: "9px 12px", fontSize: 14, fontFamily: "inherit" }} />
        <button style={btn} disabled={!words.length} onClick={() => startPractice(10)}>写 Practice {Math.min(10, words.length) || ""}</button>
        {words.length > 10 && <button style={ghost} onClick={() => startPractice(words.length)}>All {words.length}</button>}
      </div>

      {!words.length && (
        <div style={{ ...card, textAlign: "center", color: t.muted, fontSize: 15, lineHeight: 1.9, padding: "36px 20px" }}>
          <div style={{ fontSize: 30, color: t.faint, marginBottom: 8 }}>写</div>
          Your word bank is empty.<br />
          Click any word in Reader or Text, or look one up in Dictionary, then press <span style={{ color: t.gold }}>☆ Save</span>.
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
        {shown.map((w) => (
          <div key={w.zh} style={{ ...card, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 10 }}><ToneWord zh={w.zh} tones={w.tones} size={26} /><SpeakButton text={w.zh} size={30} /></span>
              <button onClick={() => removeWord(w.zh)} title="Remove"
                style={{ background: "transparent", border: "none", color: t.fainter, cursor: "pointer", fontSize: 16 }}>×</button>
            </div>
            {w.sounds && <div style={{ fontSize: 14, color: t.gold }}>{w.sounds}</div>}
            {w.meaning && <div style={{ fontSize: 14, color: t.text2, lineHeight: 1.5 }}>{w.meaning}</div>}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
              <span style={{ fontSize: 12, color: t.fainter }}>
                {SOURCE_LABEL[w.source] || ""}{w.practice?.count ? ` · practised ${w.practice.count}×` : ""}
              </span>
              <button style={{ ...ghost, padding: "4px 10px" }} onClick={() => setLearn(w)}>✍ Write it</button>
            </div>
          </div>
        ))}
      </div>

      {learn && (
        <Modal onClose={() => setLearn(null)}>
          <div style={{ textAlign: "center", marginBottom: 10 }}>
            {learn.sounds && <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, fontSize: 16, color: t.gold }}>{learn.sounds}<SpeakButton text={learn.zh} size={30} /></div>}
            {learn.meaning && <div style={{ fontSize: 14, color: t.muted }}>{learn.meaning}</div>}
          </div>
          <WritePad word={learn.zh} tones={learn.tones} mode="learn" />
        </Modal>
      )}
    </div>
  );
}
