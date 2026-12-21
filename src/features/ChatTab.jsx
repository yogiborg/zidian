// 聊 Chat tab: chat in Chinese with Sun Wukong. Every message is made of clickable words.
// History is kept in the browser. The screen talks only to a transport (see chat/transport.js),
// so a friends' shared-room transport can be added later without changing this screen.
import { useEffect, useMemo, useRef, useState } from "react";
import { useT, isChinese } from "../shared.js";
import { SegSpan, InfoPanel, Dots, attachPunct, SpeakButton, Label } from "../components.jsx";
import { WukongTransport, GREETING, WUKONG, newId, suggestChinese } from "./chat/transport.js";

const KEY = "zidian.chat.v1";
const MAX_SAVED = 200;
const transport = WukongTransport; // later: chosen from a room link

const greeting = () => ({ id: newId(), room: transport.room, from: WUKONG, ...GREETING, ts: Date.now() });
function readRoom(room) {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}")[room] || null; } catch { return null; }
}
function writeRoom(room, msgs) {
  let all = {};
  try { all = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
  all[room] = msgs.slice(-MAX_SAVED);
  localStorage.setItem(KEY, JSON.stringify(all));
}

const toSeg = ([zh, sounds_like, en_gloss]) => ({ zh, sounds_like, en_gloss });
function charMapFrom(msgs) {
  const map = {};
  for (const m of msgs) for (const [zh, , , tones = ""] of m.seg || []) {
    [...zh].filter(isChinese).forEach((c, i) => { if (!map[c] && tones[i]) map[c] = { tone: Number(tones[i]) || 0, meanings: [] }; });
  }
  return map;
}

export default function ChatTab({ onWord }) {
  const t = useT();
  const [msgs, setMsgs] = useState(() => readRoom(transport.room) || [greeting()]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [helper, setHelper] = useState("");
  const [suggestion, setSuggestion] = useState(null); // {zh, sounds, en}
  const [suggesting, setSuggesting] = useState(false);
  const [showEn, setShowEn] = useState({});           // message id → shown
  const [showPinyin, setShowPinyin] = useState(true);
  const [showGloss, setShowGloss] = useState(false);
  const [panel, setPanel] = useState({ status: "idle", char: null, word: null, segPinyin: null, detail: null });
  const cache = useRef({});
  const bottom = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { writeRoom(transport.room, msgs); }, [msgs]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs.length, sending]);
  const charMap = useMemo(() => charMapFrom(msgs), [msgs]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true); setError(null);
    const pending = { id: newId(), room: transport.room, from: { id: "me", name: "You", kind: "me" }, zh: text, seg: [[text, "", "", ""]], en: "", ts: Date.now(), pending: true };
    setMsgs((m) => [...m, pending]);
    setInput(""); setSuggestion(null);
    try {
      const { mine, replies } = await transport.send(text, msgs);
      setMsgs((m) => [...m.filter((x) => x.id !== pending.id), mine, ...replies]);
    } catch (e) {
      setMsgs((m) => m.filter((x) => x.id !== pending.id));
      setInput(text);
      setError("Couldn't reach Wukong — " + (e.message || "try again."));
    }
    setSending(false);
  };

  const suggest = async () => {
    if (!helper.trim() || suggesting) return;
    setSuggesting(true); setError(null);
    try { setSuggestion(await suggestChinese(helper.trim(), msgs)); }
    catch (e) { setError("Helper failed — " + (e.message || "try again.")); }
    setSuggesting(false);
  };

  const clear = () => {
    if (!confirm("Clear this chat?")) return;
    setMsgs([greeting()]); setShowEn({}); setPanel({ status: "idle", char: null, word: null, segPinyin: null, detail: null });
  };

  const card = { background: t.surface, border: `1px solid ${t.border}`, borderRadius: 8 };
  const toggle = (on) => ({ background: on ? t.surface2 : "transparent", border: `1px solid ${on ? t.text3 : t.border}`, color: on ? t.text : t.muted, borderRadius: 20, padding: "6px 13px", fontSize: 14, fontWeight: on ? 600 : 400, cursor: "pointer", minHeight: 36 });
  const btn = { background: t.btn, border: "none", color: t.btnText, borderRadius: 8, padding: "9px 16px", fontSize: 15, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 };
  const ghost = { background: t.surface2, border: `1px solid ${t.border}`, color: t.text2, borderRadius: 8, padding: "8px 12px", fontSize: 14, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 };
  const field = { flex: 1, minWidth: 0, background: t.inputBg, border: `1px solid ${t.border}`, borderRadius: 8, color: t.text, padding: "9px 12px", fontSize: 15, fontFamily: "inherit", resize: "none" };

  return (
    <div className="fade-in">
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, flexWrap: "wrap" }}>
        <span style={{ fontSize: 22 }}>🐒</span>
        <div>
          <div style={{ fontSize: 15, color: t.text, fontWeight: "bold" }}>孙悟空 <span style={{ fontSize: 13, color: t.gold, fontWeight: "normal" }}>swun-woo-kong</span></div>
          <div style={{ fontSize: 13, color: t.muted }}>The Monkey King · speaks simple Chinese</div>
        </div>
        <span style={{ flex: 1 }} />
        <button style={toggle(showPinyin)} aria-pressed={showPinyin} onClick={() => setShowPinyin((v) => !v)}>{showPinyin ? "✓ " : ""}Sounds</button>
        <button style={toggle(showGloss)} aria-pressed={showGloss} onClick={() => setShowGloss((v) => !v)}>{showGloss ? "✓ " : ""}Meanings</button>
        <button style={toggle(false)} onClick={clear}>Clear</button>
      </div>

      <div className="reader-layout">
        <div className="article-pane">
          {/* Messages */}
          <div style={{ ...card, padding: "14px 14px 6px", minHeight: 260, maxHeight: "58vh", overflowY: "auto" }}>
            {msgs.map((m) => {
              const mine = m.from.kind === "me";
              return (
                <div key={m.id} className="fade-in" style={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start", marginBottom: 10 }}>
                  <div style={{ maxWidth: "88%", background: mine ? t.accentBg : t.surface2, border: `1px solid ${mine ? t.accentBorder : t.border}`, borderRadius: 10, padding: "6px 10px", opacity: m.pending ? 0.6 : 1 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", rowGap: 4, wordBreak: "break-word" }}>
                      {attachPunct((m.seg || []).map(toSeg)).map((s, i) => (
                        <SegSpan key={i} seg={s} charMap={charMap} showPinyin={showPinyin} showGloss={showGloss}
                          isActive={panel.word === s.zh} onClick={() => onWord(s, cache, setPanel)} />
                      ))}
                    </div>
                    {(m.en || !mine) && (<>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: mine ? "flex-end" : "flex-start" }}>
                        {!m.pending && <SpeakButton text={m.zh} size={28} label="Play message" />}
                        {m.en && <button onClick={() => setShowEn((v) => ({ ...v, [m.id]: !v[m.id] }))}
                          style={{ background: "transparent", border: "none", color: t.muted, fontSize: 13, cursor: "pointer", padding: "4px 0" }}>
                          {showEn[m.id] ? "▾ EN" : "▸ EN"}
                        </button>}
                      </div>
                      <div style={{ textAlign: mine ? "right" : "left" }}>
                        {showEn[m.id] && <div style={{ fontSize: 14, color: t.muted, marginTop: 2 }}>{m.en}</div>}
                      </div>
                    </>)}
                  </div>
                </div>
              );
            })}
            {sending && <div style={{ marginBottom: 10, paddingLeft: 6 }}><Dots /></div>}
            <div ref={bottom} />
          </div>

          {error && <div style={{ color: t.accent, fontSize: 14, margin: "8px 2px" }}>{error}</div>}

          {/* Chinese input */}
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <textarea ref={inputRef} rows={1} value={input} onChange={(e) => setInput(e.target.value)} style={field}
              placeholder="用中文说… (type in Chinese)"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button style={btn} onClick={send} disabled={!input.trim() || sending}>发 Send</button>
          </div>

          {/* Helper: English / mixed → suggested Chinese */}
          <div style={{ ...card, padding: "12px 14px", marginTop: 10 }}>
            <Label style={{ marginBottom: 8 }}>Helper · say it in English or mix</Label>
            <div style={{ display: "flex", gap: 8 }}>
              <input value={helper} onChange={(e) => setHelper(e.target.value)} style={{ ...field, fontSize: 14 }}
                placeholder="e.g. I want to eat a 桃子 too"
                onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && suggest()} />
              <button style={ghost} onClick={suggest} disabled={!helper.trim() || suggesting}>{suggesting ? <Dots /> : "→ 中文"}</button>
            </div>
            {suggestion && (
              <div className="fade-in" style={{ marginTop: 10, padding: "10px 12px", background: t.bg, borderRadius: 10 }}>
                <div style={{ fontSize: 18, color: t.text }}>{suggestion.zh}</div>
                <div style={{ fontSize: 14, color: t.gold, margin: "3px 0" }}>{suggestion.sounds}</div>
                <div style={{ fontSize: 14, color: t.muted }}>{suggestion.en}</div>
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  <button style={ghost} onClick={() => { setInput(suggestion.zh); setHelper(""); setSuggestion(null); inputRef.current?.focus(); }}>✎ Use (edit before sending)</button>
                  <button style={{ ...ghost, background: "transparent" }} onClick={() => setSuggestion(null)}>✕</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={`info-pane${panel.status === "idle" ? " idle" : ""}`}>
          <InfoPanel ps={panel} charMap={charMap} source="chat" onClose={() => setPanel({ status: "idle", char: null, word: null, segPinyin: null, detail: null })} />
        </div>
      </div>
    </div>
  );
}
