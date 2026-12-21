import { useState, useRef, useCallback } from "react";
import { TC, TONE_MARK, DARK, LIGHT, Th, useT, isChinese, isChineseText, FONT_UI, FONT_ZH, FONT_SERIF } from "./shared.js";
import { WordActions } from "./features/WordActions.jsx";
import { callAPI, callAPIText, fetchWordDetail } from "./api.js";
import { Dots, Sec, SegSpan, InfoPanel, attachPunct, Label, SpeakButton } from "./components.jsx";
import WriteTab from "./features/WriteTab.jsx";
import JourneyTab from "./features/JourneyTab.jsx";
import ChatTab from "./features/ChatTab.jsx";

/* ── Global CSS ───────────────────────────────────────────────────── */
const globalCSS = (t) => `
  *{box-sizing:border-box;margin:0;padding:0;}
  html{-webkit-text-size-adjust:100%;}
  body{background:${t.bg};color:${t.text};font-family:${FONT_SERIF};font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased;}
  .zh{font-family:${FONT_ZH};}
  .ui,input,textarea,button,select{font-family:${FONT_UI};}
  input,textarea,button,select{font-size:inherit;line-height:inherit;}
  .label{font-family:${FONT_UI};font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${t.gold};line-height:1.3;}
  .clamp2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
  .skip{position:absolute;left:-999px;top:8px;z-index:100;background:${t.btn};color:${t.btnText};padding:10px 16px;border-radius:10px;}
  .skip:focus{left:12px;}
  ::selection{background:${t.brand}55;}
  input::placeholder,textarea::placeholder{color:${t.faint};}
  input:focus,textarea:focus{border-color:${t.accent} !important;outline:none;box-shadow:0 0 0 3px ${t.accentBg};}
  :focus-visible{outline:2px solid ${t.accent};outline-offset:2px;border-radius:6px;}
  button{transition:background .15s,border-color .15s,color .15s,transform .05s;}
  button:active:not(:disabled){transform:scale(.97);}
  button:disabled{opacity:0.45;cursor:not-allowed;}
  ::-webkit-scrollbar{width:8px;height:8px;}
  ::-webkit-scrollbar-track{background:transparent;}
  ::-webkit-scrollbar-thumb{background:${t.scrollThumb};border-radius:8px;}
  @keyframes pulse{0%,100%{opacity:.35}50%{opacity:1}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  @keyframes toastIn{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
  @keyframes sheetUp{from{transform:translateY(100%)}to{transform:none}}
  .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:${t.brand};animation:pulse 1.2s ease-in-out infinite;}
  .dot:nth-child(2){animation-delay:.2s}.dot:nth-child(3){animation-delay:.4s}
  .fade-in{animation:fadeIn .2s ease both;}

  /* Header + tabs */
  .hdr{position:sticky;top:0;z-index:50;background:${t.surface}ee;backdrop-filter:saturate(1.4) blur(10px);-webkit-backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid ${t.border};}
  .hdr-in{max-width:1140px;margin:0 auto;padding:10px 20px;display:flex;align-items:center;justify-content:space-between;gap:16px;}
  .tabbar{display:flex;gap:2px;background:${t.surface2};border:1px solid ${t.border};border-radius:12px;padding:3px;}
  .modebtn{display:flex;align-items:center;gap:6px;background:transparent;border:none;color:${t.muted};padding:7px 12px;border-radius:9px;cursor:pointer;font-size:14px;font-weight:500;white-space:nowrap;}
  .modebtn:hover{color:${t.text};background:${t.surface};}
  .modebtn[aria-current="page"]{background:${t.surface};color:${t.text};box-shadow:0 1px 2px #0003;}
  .modebtn .tabzh{font-family:${FONT_ZH};font-size:17px;font-weight:700;}
  .modebtn[aria-current="page"] .tabzh{color:${t.brand};text-shadow:0 0 12px ${t.brand}66;}

  /* Reading layout */
  .reader-layout{display:flex;gap:24px;align-items:flex-start;}
  .info-pane{flex:0 0 320px;position:sticky;top:76px;background:${t.surface};border:1px solid ${t.border};border-radius:14px;padding:18px;max-height:calc(100vh - 96px);overflow-y:auto;}
  .sheet-close{display:none;}
  .article-pane{flex:1 1 55%;min-width:0;}
  .paste-cols{display:flex;gap:24px;align-items:flex-start;}
  .paste-en{flex:0 0 38%;min-width:0;}
  .paste-zh{flex:1 1 55%;min-width:0;}

  @media(max-width:760px){
    .hdr{backdrop-filter:none;-webkit-backdrop-filter:none;background:${t.surface};}
    .hdr-in{padding:10px 14px;}
    .hdr .tagline{display:none;}
    /* Tabs become an app-style bar at the bottom of the screen */
    .tabbar{position:fixed;left:0;right:0;bottom:0;z-index:60;border-radius:0;border:none;border-top:1px solid ${t.border};background:${t.surface}f5;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);padding:4px 4px calc(4px + env(safe-area-inset-bottom));justify-content:space-around;}
    .modebtn{flex:1;flex-direction:column;gap:1px;padding:6px 2px;font-size:11px;border-radius:8px;min-height:50px;justify-content:center;}
    .modebtn[aria-current="page"]{box-shadow:none;background:${t.accentBg};}
    .modebtn .tabzh{font-size:19px;line-height:1.1;}
    .mpad{padding:14px 12px calc(84px + env(safe-area-inset-bottom))!important;}
    .reader-layout,.paste-cols{flex-direction:column;}
    .article-pane,.paste-en,.paste-zh{width:100%!important;flex:none!important;}
    /* The word breakdown slides up from the bottom when you tap a word */
    .info-pane{position:fixed!important;left:0;right:0;bottom:calc(63px + env(safe-area-inset-bottom));top:auto!important;z-index:55;width:auto!important;flex:none!important;max-height:62vh!important;border-radius:18px 18px 0 0;border:none;border-top:1px solid ${t.border};box-shadow:0 -10px 40px #0006;padding:10px 18px 18px;animation:sheetUp .25s ease both;}
    .info-pane::before{content:"";display:block;width:40px;height:4px;border-radius:4px;background:${t.border};margin:0 auto 8px;}
    .info-pane.idle{display:none;}
    .sheet-close{display:flex;}
  }
  @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;}}
`;


/* ── Shared segmentation pipeline ────────────────────────────────── */
async function segmentChunk(chunk) {
  const raw = await callAPIText(
    `Split this Chinese text into words. Text: ${chunk}

Output one word per line, tab-separated, no headers:
CHINESE_WORD\tPINYIN\tENGLISH_GLOSS\tSOUNDS_LIKE

SOUNDS_LIKE is an English phonetic respelling like "way jee bye kuh" for 维基百科 or "nee how" for 你好.
Punctuation (。，！？…、"") gets its own line: 。\t\t\t
Pinyin uses tone marks. Gloss is 1-3 words.
Output ONLY the lines.`,
    "Chinese language expert. Output only tab-separated lines, no explanation, no headers.",
    3000
  );
  return raw.trim().split("\n").map(line => {
    const p = line.split("\t");
    return { zh:(p[0]||"").trim(), pinyin:(p[1]||"").trim(), en_gloss:(p[2]||"").trim(), sounds_like:(p[3]||"").trim() };
  }).filter(s => s.zh.length > 0);
}

async function segmentText(body) {
  const CHUNK = 200;
  if (body.length <= CHUNK) return segmentChunk(body);
  // Split at sentence/clause boundaries to keep chunks coherent
  const chunks = [];
  let start = 0;
  while (start < body.length) {
    let end = Math.min(start + CHUNK, body.length);
    if (end < body.length) {
      const b1 = body.lastIndexOf("。", end);
      if (b1 > start + 60) { end = b1 + 1; }
      else {
        const b2 = body.lastIndexOf("，", end);
        if (b2 > start + 60) end = b2 + 1;
      }
    }
    chunks.push(body.slice(start, end));
    start = end;
  }
  // All chunks run in parallel; results keep their original order.
  const parts = await Promise.all(chunks.filter(c => c.trim()).map(segmentChunk));
  return parts.flat();
}

async function fetchCharMap(body) {
  const uniqueChars = [...new Set([...body].filter(isChinese))];
  if (!uniqueChars.length) return {};
  const raw = await callAPIText(
    `For each of these Chinese characters: ${uniqueChars.join(" ")}
Output one line per character (pipe-separated):
CHAR|PINYIN|TONE|MEANING1,MEANING2|HSK

Example: 水|shuǐ|3|water,river|1
TONE is 1-4 or 0. HSK is 1-6 or 0 if unknown. Output ONLY the lines.`,
    "Output only pipe-separated lines, one per character. No headers, no explanation.",
    3000
  );
  const map = {};
  raw.trim().split("\n").forEach(line => {
    const p = line.split("|");
    if (p.length >= 4 && p[0].trim()) {
      map[p[0].trim()] = {
        pinyin: p[1]?.trim()||"", tone: parseInt(p[2])||0,
        meanings: (p[3]||"").split(",").map(m=>m.trim()).filter(Boolean),
        hsk_level: parseInt(p[4])||null,
      };
    }
  });
  return map;
}


/* ── Dictionary components ────────────────────────────────────────── */
function DictSec({label,children}) {
  const t = useT();
  return <div style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${t.border}`}}>
    <div className="label" style={{marginBottom:8}}>{label}</div>
    {children}
  </div>;
}

function DictZh({ d, onLookup }) {
  const t = useT();
  return (
    <div style={{background:t.surface,border:`1px solid ${t.border}`,borderRadius:14,padding:"22px 24px"}}>
      <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:4}}><div className="zh" lang="zh-CN" style={{fontSize:54,fontWeight:700,lineHeight:1.1,color:t.text}}>{d.word}</div><SpeakButton text={d.word} size={40}/></div>
      {d.traditional&&d.traditional!==d.word&&<div style={{fontSize:14,color:t.faint,marginBottom:4}}>Traditional: {d.traditional}</div>}
      {d.sounds_like&&<div style={{fontSize:18,color:t.gold,marginBottom:10}}>{d.sounds_like}</div>}
      <WordActions zh={d.word} source="dict" sounds={d.sounds_like||""} meaning={d.meanings?.[0]?.definition||""} tones={{}}/>

      {d.components?.length>0&&<DictSec label="Character Breakdown">
        {d.components.map((c,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:10,background:t.bg,borderRadius:8,padding:"6px 10px",marginBottom:4}}>
            <span style={{fontSize:20,minWidth:24,color:t.text}}>{c.char}</span>
            <span style={{fontSize:13,color:t.faint,minWidth:52}}>{c.sounds_like||c.pinyin}</span>
            <span style={{fontSize:14,color:t.muted}}>{c.meaning}</span>
          </div>
        ))}
      </DictSec>}

      {d.construction&&<DictSec label="Character Construction">
        <div style={{fontSize:14,color:t.text3,lineHeight:1.8}}>{d.construction}</div>
      </DictSec>}

      {d.meanings?.length>0&&<DictSec label="Definitions">
        {d.meanings.map((m,i)=>(
          <div key={i} style={{marginBottom:14,paddingBottom:14,borderBottom:`1px solid ${t.surface2}`}}>
            <span style={{display:"inline-block",background:t.goldBg,borderRadius:8,color:t.gold,fontSize:12,padding:"2px 6px",marginRight:8}}>{m.part_of_speech}</span>
            <span style={{fontSize:14,color:t.text2,lineHeight:1.6}}>{m.definition}</span>
            {m.example_zh&&<div style={{marginTop:7,paddingLeft:12,borderLeft:`2px solid ${t.border}`}}>
              <div style={{fontSize:14,marginBottom:2,color:t.text}}>{m.example_zh}</div>
              {(m.example_sounds_like||m.example_pinyin)&&<div style={{fontSize:13,color:t.faint,marginBottom:2}}>{m.example_sounds_like||m.example_pinyin}</div>}
              <div style={{fontSize:14,color:t.muted}}>{m.example_en}</div>
            </div>}
          </div>
        ))}
      </DictSec>}

      {d.etymology&&<DictSec label="Etymology">
        <div style={{fontSize:14,color:t.text3,lineHeight:1.8}}>{d.etymology}</div>
      </DictSec>}

      {d.related_words?.length>0&&<DictSec label="Related Words">
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:8}}>
          {d.related_words.map((w,i)=>(
            <div key={i} onClick={()=>onLookup&&onLookup(w.word)}
              onMouseEnter={e=>e.currentTarget.style.borderColor=t.accentBorder}
              onMouseLeave={e=>e.currentTarget.style.borderColor=t.border}
              style={{background:t.bg,border:`1px solid ${t.border}`,borderRadius:10,padding:"9px 11px",cursor:"pointer",transition:"border-color 0.15s"}}>
              <div style={{fontSize:20,marginBottom:2,color:t.text}}>{w.word}</div>
              <div style={{fontSize:13,color:t.faint,marginBottom:3}}>{w.sounds_like||w.pinyin}</div>
              <div style={{fontSize:13,color:t.muted,lineHeight:1.4}}>{w.meaning}</div>
            </div>
          ))}
        </div>
      </DictSec>}

      {d.cultural_note&&<DictSec label="Cultural Note">
        <div style={{fontSize:14,color:t.text3,lineHeight:1.8}}>{d.cultural_note}</div>
      </DictSec>}
    </div>
  );
}

function DictEn({ d, onLookup }) {
  const t = useT();
  return (
    <div style={{background:t.surface,border:`1px solid ${t.border}`,borderRadius:14,padding:"22px 24px"}}>
      <div style={{fontSize:38,fontWeight:"bold",lineHeight:1.1,marginBottom:4,color:t.text}}>{d.english_word}</div>
      <div className="label" style={{marginBottom:18}}>English → Chinese</div>
      {d.entries?.map((entry,ei)=>(
        <div key={ei} style={{marginBottom:22,paddingBottom:22,borderBottom:`1px solid ${t.border}`}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <span style={{display:"inline-block",background:t.goldBg,borderRadius:8,color:t.gold,fontSize:12,padding:"2px 6px"}}>{entry.part_of_speech}</span>
            <span style={{fontSize:14,color:t.text2}}>{entry.meaning_en}</span>
          </div>
          {entry.chinese_translations?.map((tr,ti)=>(
            <div key={ti}
              onClick={()=>onLookup&&onLookup(tr.word)}
              onMouseEnter={e=>e.currentTarget.style.borderLeftColor=t.accent}
              onMouseLeave={e=>e.currentTarget.style.borderLeftColor=Object.values(TC(t.dark))[ti%4]||t.accent}
              style={{background:t.bg,borderRadius:10,padding:"12px 14px",marginBottom:8,cursor:"pointer",borderLeft:`3px solid ${Object.values(TC(t.dark))[ti%4]||t.accent}`,transition:"border-left-color 0.15s"}}>
              <div style={{display:"flex",alignItems:"baseline",gap:12,marginBottom:4,flexWrap:"wrap"}}>
                <span style={{fontSize:26,fontWeight:"bold",color:t.text}}>{tr.word}</span>
                <span style={{fontSize:14,color:t.muted}}>{tr.pinyin}</span>
                {tr.sounds_like&&<span style={{fontSize:14,color:t.text2}}>"{tr.sounds_like}"</span>}
              </div>
              {tr.literal_meaning&&<div style={{fontSize:14,color:t.faint,marginBottom:5}}>lit. "{tr.literal_meaning}"</div>}
              {tr.example_zh&&<div style={{paddingLeft:10,borderLeft:`2px solid ${t.border}`,marginBottom:4}}>
                <div style={{fontSize:15,marginBottom:2,color:t.text}}>{tr.example_zh}</div>
                {(tr.example_sounds_like||tr.example_pinyin)&&<div style={{fontSize:13,color:t.faint,marginBottom:2}}>{tr.example_sounds_like||tr.example_pinyin}</div>}
                <div style={{fontSize:14,color:t.muted}}>{tr.example_en}</div>
              </div>}
              {tr.notes&&<div style={{fontSize:13,color:t.faint,marginTop:4}}>↳ {tr.notes}</div>}
            </div>
          ))}
        </div>
      ))}
      {d.usage_note&&(
        <div style={{background:t.bg,borderRadius:10,padding:"12px 14px",border:`1px solid ${t.border}`}}>
          <div className="label" style={{marginBottom:6}}>Usage Note</div>
          <div style={{fontSize:15,color:t.text3,lineHeight:1.7}}>{d.usage_note}</div>
        </div>
      )}
    </div>
  );
}

/* ── Style helpers (theme-dependent) ─────────────────────────────── */
function makeS(t) {
  return {
    inp: {background:t.inputBg,border:`1px solid ${t.border}`,borderRadius:12,color:t.text,padding:"12px 14px",fontSize:16,flex:1,minWidth:0},
    btn: {background:t.btn,border:"none",borderRadius:12,color:t.btnText,padding:"12px 20px",fontSize:15,cursor:"pointer",fontWeight:600,whiteSpace:"nowrap",minHeight:46,boxShadow:`0 0 18px ${t.brand}33`},
    outBtn: {background:t.surface,border:`1px solid ${t.border}`,borderRadius:12,color:t.text2,padding:"11px 16px",fontSize:15,cursor:"pointer",whiteSpace:"nowrap",minHeight:44},
    // Display toggles are quiet (they're settings, not actions): neutral, with a check when on.
    toggle: (on) => ({background:on?t.surface2:"transparent",border:`1px solid ${on?t.text3:t.border}`,borderRadius:20,color:on?t.text:t.muted,padding:"6px 13px",fontSize:14,fontWeight:on?600:400,cursor:"pointer",minHeight:36}),
    sugg: {background:t.surface,border:`1px solid ${t.border}`,borderRadius:20,color:t.text2,padding:"8px 14px",fontSize:15,cursor:"pointer",minHeight:38},
    card: {background:t.surface,border:`1px solid ${t.border}`,borderRadius:14,padding:"22px 24px",marginBottom:14},
  };
}

const READER_SUGG = ["冰 Ice","饺子 Dumplings","太空 Space","功夫 Kung Fu","茶 Tea","书法 Calligraphy","龙舟 Dragon Boat","半导体 Semiconductors"];
const DICT_SUGG_ZH = ["水","龙","爱","学","冰","心"];
const DICT_SUGG_EN = ["can","light","time","know"];

// Tone key: colour, tone mark and name together, so it works without colour too.
function ToneKey() {
  const t = useT();
  return (
    <div className="ui" style={{display:"flex",gap:12,marginLeft:4,alignItems:"center",flexWrap:"wrap"}} aria-label="Tone key">
      {[[1,"high"],[2,"rising"],[3,"dipping"],[4,"falling"]].map(([tone,lbl])=>(
        <span key={tone} style={{display:"flex",alignItems:"center",gap:4,fontSize:13,color:t.text3}}>
          <span aria-hidden="true" style={{fontWeight:800,fontSize:15,color:t.tones?TC(t.dark)[tone]:t.text2}}>{TONE_MARK[tone]}</span>{lbl}
        </span>
      ))}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════ */
export default function Zidian() {
  // Follows the device's light/dark setting until you pick one; your choice is remembered.
  const [dark, setDarkState] = useState(() => {
    const saved = localStorage.getItem("zidian.theme");
    if (saved) return saved === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
  });
  const setDark = (f) => setDarkState(d => { const v = typeof f === "function" ? f(d) : f; localStorage.setItem("zidian.theme", v ? "dark" : "light"); return v; });
  // Tone colours on/off (some people find the colours distracting); remembered.
  const [tones, setTonesState] = useState(() => localStorage.getItem("zidian.tones") !== "off");
  const setTones = (v) => { setTonesState(v); localStorage.setItem("zidian.tones", v ? "on" : "off"); };
  const t = { ...(dark ? DARK : LIGHT), tones };
  const S = makeS(t);

  const [mode, setMode] = useState("reader");
  const [toast, setToast] = useState(null);

  /* ── reader state ── */
  const [topicInput, setTopicInput] = useState("");
  const [currentTopic, setCurrentTopic] = useState("");
  const [sections, setSections] = useState([]);
  const [charMap, setCharMap] = useState({});
  const [panelState, setPanelState] = useState({status:"idle",char:null,word:null,segPinyin:null,detail:null});
  const [articleLoading, setArticleLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const [articleError, setArticleError] = useState(null);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showGloss, setShowGloss] = useState(false);
  const [showSounds, setShowSounds] = useState(false);

  /* ── dict state ── */
  const [dictInput, setDictInput] = useState("");
  const [dictResult, setDictResult] = useState(null);
  const [dictLoading, setDictLoading] = useState(false);
  const [dictError, setDictError] = useState(null);

  /* ── paste state ── */
  const [pasteInput, setPasteInput] = useState("");
  const [pasteData, setPasteData] = useState(null);
  const [pasteLoading, setPasteLoading] = useState(false);
  const [pasteError, setPasteError] = useState(null);
  const [pastePanel, setPastePanel] = useState({status:"idle",char:null,word:null,segPinyin:null,detail:null});
  const [pastePinyin, setPastePinyin] = useState(true);
  const [pasteGloss, setPasteGloss] = useState(false);
  const [pasteSounds, setPasteSounds] = useState(false);

  const detailCache = useRef({});
  const pasteDetailCache = useRef({});
  const usedAngles = useRef([]);
  const bgFetchActive = useRef(false);

  // In-flight detail requests, so a click and the background prefetch share one call.
  const pendingDetail = useRef(new Map());
  const getDetail = (zh, cache) => {
    if (cache.current[zh]) return Promise.resolve(cache.current[zh]);
    const key = (cache === detailCache ? "a:" : "p:") + zh;
    if (!pendingDetail.current.has(key)) {
      const p = fetchWordDetail(zh)
        .then(d => { cache.current[zh] = d; return d; })
        .finally(() => pendingDetail.current.delete(key));
      pendingDetail.current.set(key, p);
    }
    return pendingDetail.current.get(key);
  };

  const bgFetchWords = async (segments, cache) => {
    const unique = [...new Set(segments.filter(s => [...s.zh].some(isChinese)).map(s => s.zh))]
      .filter(w => !cache.current[w]);
    if (!unique.length) return;
    bgFetchActive.current = true;
    const BATCH = 4; // prefetch 4 at a time
    for (let i = 0; i < unique.length; i += BATCH) {
      if (!bgFetchActive.current) break;
      const batch = unique.slice(i, i + BATCH).filter(w => !cache.current[w]);
      await Promise.all(batch.map(async (zh) => {
        try {
          await getDetail(zh, cache);
        } catch(e) { /* skip */ }
      }));
    }
    bgFetchActive.current = false;
  };
  const patchMissingChars = async (text, updateFn) => {
    const missing = [...new Set([...text].filter(isChinese))].filter(ch => !charMap[ch]);
    if (!missing.length) return;
    try {
      const raw = await callAPIText(
        "For each: " + missing.join(" ") + "\nOutput CHAR|PINYIN|TONE|MEANING1,MEANING2|HSK per line. Example: 水|shuǐ|3|water,river|1. Output ONLY lines.",
        "Output only pipe-separated lines.", 3000
      );
      const extra = {};
      raw.trim().split("\n").forEach(line => {
        const p = line.split("|");
        if (p.length >= 4 && p[0].trim()) extra[p[0].trim()] = { pinyin:p[1]?.trim()||"", tone:parseInt(p[2])||0, meanings:(p[3]||"").split(",").map(m=>m.trim()).filter(Boolean) };
      });
      if (Object.keys(extra).length) updateFn(extra);
    } catch(e) {}
  };
  const [collapsed, setCollapsed] = useState({});
  const toggleCollapse = (i) => setCollapsed(prev => ({...prev, [i]: !prev[i]}));
  const mergeCharMap = (nd) => setCharMap(prev=>({...prev,...nd}));

  /* ── toast helper ── */
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1500);
  };

  /* ── article generation ── */
  const generateSection = async (topic, angles, seed) => {
    const usedStr = angles.length ? `Already covered: ${angles.slice(-3).join("; ")}. Pick a different angle.` : "";
    const rawText = await callAPIText(
      `Topic: "${topic}". Seed:${seed}. ${usedStr}
Write a short Chinese passage (40-50 Chinese characters). One angle: surprising fact, how-it-works, historical moment, or cultural custom. Clear and direct, like a magazine.

Output in EXACTLY this format:
ANGLE: two to four word label
TITLE_ZH: Chinese title
TITLE_EN: English title
ZH: Chinese passage text here
EN: English translation here

No extra lines. No markdown. Just those 5 lines.`,
      "Output exactly 5 labeled lines: ANGLE, TITLE_ZH, TITLE_EN, ZH, EN. Nothing else."
    );
    const lines = {};
    rawText.trim().split("\n").forEach(line => {
      const c = line.indexOf(":");
      if (c > 0) lines[line.slice(0,c).trim().toUpperCase()] = line.slice(c+1).trim();
    });
    const body = lines["ZH"] || "";
    const [segments, charData] = await Promise.all([segmentText(body), fetchCharMap(body)]);
    return { art:{ angle:lines["ANGLE"]||"fact", title_zh:lines["TITLE_ZH"]||topic, title_en:lines["TITLE_EN"]||topic, segments, body_en:lines["EN"]||"" }, charData };
  };

  const generateArticle = async () => {
    if (!topicInput.trim()) return;
    setArticleLoading(true); setSections([]); setCharMap({}); setArticleError(null);
    setPanelState({status:"idle",char:null,word:null,segPinyin:null,detail:null});
    usedAngles.current = []; detailCache.current = {}; setCollapsed({});
    bgFetchActive.current = false;
    try {
      const seed = Math.floor(Math.random()*99999);
      const { art, charData } = await generateSection(topicInput, [], seed);
      if (!art.segments?.length) throw new Error("No segments returned — try again.");
      usedAngles.current = [art.angle];
      setSections([art]); setCurrentTopic(topicInput); mergeCharMap(charData);
      bgFetchActive.current = false;
      setTimeout(() => bgFetchWords(art.segments, detailCache), 300);
      setTimeout(() => patchMissingChars(art.segments.map(s=>s.zh).join(""), mergeCharMap), 3000);
    } catch(e) { setArticleError(e.message||"Failed to generate."); }
    setArticleLoading(false);
  };

  const loadMore = async () => {
    setMoreLoading(true);
    try {
      const seed = Math.floor(Math.random()*99999);
      const { art, charData } = await generateSection(currentTopic, usedAngles.current, seed);
      if (art.segments?.length) {
        usedAngles.current = [...usedAngles.current, art.angle];
        setSections(prev=>[...prev, art]); mergeCharMap(charData);
        setTimeout(() => bgFetchWords(art.segments, detailCache), 300);
      }
    } catch(e) { console.error(e); }
    setMoreLoading(false);
  };

  /* ── word click (shared) ── */
  const handleWordClick = useCallback(async (seg, cache, setPanel, copy=true) => {
    const firstCh = [...seg.zh].find(isChinese);
    if (!firstCh) return;
    if (copy) {
      try { await navigator.clipboard.writeText(seg.zh); showToast("Copied " + seg.zh); } catch {}
    }
    const key = seg.zh;
    if (cache.current[key]) {
      setPanel({status:"done",char:firstCh,word:seg.zh,segPinyin:seg.pinyin,segSounds:seg.sounds_like||"",detail:cache.current[key]});
      return;
    }
    setPanel({status:"loading-detail",char:firstCh,word:seg.zh,segPinyin:seg.pinyin,segSounds:seg.sounds_like||"",detail:null});
    try {
      const detail = await getDetail(key, cache);
      setPanel({status:"done",char:firstCh,word:seg.zh,segPinyin:seg.pinyin,segSounds:seg.sounds_like||"",detail});
    } catch(e) { console.error(e); }
  }, []);

  const handleSegClick = useCallback((seg) => handleWordClick(seg, detailCache, setPanelState), [handleWordClick]);
  const handlePasteClick = useCallback((seg) => handleWordClick(seg, pasteDetailCache, setPastePanel), [handleWordClick]);

  /* ── paste processing ── */
  const processPaste = async () => {
    if (!pasteInput.trim()) return;
    const zhText = pasteInput.trim();
    if (!isChineseText(zhText)) {
      setPasteError("No Chinese characters found. Please paste Chinese text.");
      return;
    }
    setPasteLoading(true); setPasteData(null); setPasteError(null);
    setPastePanel({status:"idle",char:null,word:null,segPinyin:null,detail:null});
    pasteDetailCache.current = {};
    try {
      const [translation, segments, charData] = await Promise.all([
        callAPIText(
          `Translate this Chinese text to English naturally:\n${zhText}\n\nOutput ONLY the English translation, nothing else.`,
          "You are a Chinese-English translator. Output only the translation.",
          3000
        ),
        segmentText(zhText),
        fetchCharMap(zhText),
      ]);
      setPasteData({ segments, charMap:charData, translation:translation.trim(), original:zhText });
      setTimeout(() => bgFetchWords(segments, pasteDetailCache), 300);
      setTimeout(() => {
        const allCh = segments.map(s=>s.zh).join("");
        const miss = [...new Set([...allCh].filter(isChinese))].filter(ch => !charData[ch]);
        if (!miss.length) return;
        callAPIText("For each: " + miss.join(" ") + "\nOutput CHAR|PINYIN|TONE|MEANING1,MEANING2|HSK per line. Example: 水|shuǐ|3|water,river|1. Output ONLY lines.", "Output only pipe-separated lines.", 3000)
          .then(raw => {
            const extra = {};
            raw.trim().split("\n").forEach(line => {
              const p = line.split("|");
              if (p.length >= 4 && p[0].trim()) extra[p[0].trim()] = { pinyin:p[1]?.trim()||"", tone:parseInt(p[2])||0, meanings:(p[3]||"").split(",").map(m=>m.trim()).filter(Boolean) };
            });
            if (Object.keys(extra).length) setPasteData(prev => prev ? {...prev, charMap:{...prev.charMap,...extra}} : prev);
          }).catch(()=>{});
      }, 3000);
    } catch(e) { setPasteError(e.message||"Failed to process."); }
    setPasteLoading(false);
  };

  /* ── dict ── */
  const lookupDict = async (overrideWord) => {
    const word = overrideWord || dictInput;
    if (!word.trim()) return;
    if (overrideWord) setDictInput(overrideWord);
    setDictLoading(true); setDictResult(null); setDictError(null);
    const isZh = isChineseText(word);
    try {
      let data;
      if (isZh) {
        data = await callAPI(
          `Chinese dictionary entry for: "${word}". Return ONLY raw JSON: {word, sounds_like: "phonetic respelling like 'shway' for 水", traditional, meanings: [{part_of_speech, definition, example_zh, example_sounds_like: "phonetic respelling of example", example_en}], construction: "1-2 sentences on how the character is built — what strokes or radicals make it up and why", etymology: "2-3 sentences on historical origin", components: [{char, sounds_like: "phonetic respelling", meaning}], related_words: [{word, sounds_like: "phonetic respelling", meaning}] (max 6), cultural_note: "1-2 interesting sentences"}`,
          "Chinese language expert. Return only raw JSON, no markdown."
        );
        data.mode = "zh";
      } else {
        data = await callAPI(
          `Bilingual dictionary entry for the English word: "${word}". Multiple distinct meanings. Return ONLY raw JSON: {english_word: "${word}", entries: [{meaning_en: "this sense", part_of_speech: "noun/verb/etc", chinese_translations: [{word, pinyin, sounds_like: "phonetic respelling", literal_meaning: "what characters mean literally", example_zh, example_pinyin, example_en, notes: "when to use vs others (optional)"}]}], usage_note: "important note about differences"}`,
          "Bilingual Chinese-English dictionary expert. Return only raw JSON, no markdown."
        );
        data.mode = "en";
      }
      setDictResult(data);
    } catch(e) { setDictError("Lookup failed — " + (e.message||"try again.")); }
    setDictLoading(false);
  };

  /* ═══════════ RENDER ═══════════ */
  return (
    <Th.Provider value={t}>
      <style>{globalCSS(t)}</style>

      {/* Copy toast */}
      {toast && (
        <div role="status" style={{position:"fixed",bottom:"calc(96px + env(safe-area-inset-bottom))",left:"50%",transform:"translateX(-50%)",background:t.text,color:t.bg,borderRadius:20,padding:"7px 18px",fontSize:15,zIndex:9999,pointerEvents:"none",animation:"toastIn .2s ease both",whiteSpace:"nowrap"}}>
          {toast}
        </div>
      )}

      <div style={{background:t.bg,color:t.text,minHeight:"100vh",display:"flex",flexDirection:"column"}}>

        <a className="skip ui" href="#main">Skip to content</a>
        {/* Header */}
        <header className="hdr">
          <div className="hdr-in">
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <span className="zh" aria-hidden="true" style={{fontSize:34,fontWeight:700,lineHeight:1,color:t.brand,textShadow:`0 0 18px ${t.brand}66`}}>字</span>
              <div style={{lineHeight:1.25}}>
                <div className="ui" style={{fontSize:14,fontWeight:800,letterSpacing:"0.28em",color:t.accent}}>ZÌDIǍN</div>
                <div className="tagline" style={{fontSize:13,color:t.muted}}>Chinese, one word at a time</div>
              </div>
            </div>

            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <nav className="tabbar" aria-label="Sections">
                {[["reader","阅","Reader"],["paste","文","Text"],["dict","词","Dictionary"],["write","写","Write"],["journey","西","Journey"],["chat","聊","Chat"]].map(([id,zh,lbl])=>(
                  <button key={id} className="modebtn" onClick={()=>setMode(id)} aria-current={mode===id?"page":undefined}>
                    <span className="tabzh" aria-hidden="true">{zh}</span><span>{lbl}</span>
                  </button>
                ))}
              </nav>
              {/* Tone colours on/off */}
              <button onClick={()=>setTones(!tones)} aria-pressed={tones} aria-label="Tone colours" title={tones ? "Hide tone colours" : "Show tone colours"}
                style={{display:"flex",alignItems:"center",gap:2,height:40,padding:"0 10px",flexShrink:0,background:t.surface2,border:`1px solid ${t.border}`,borderRadius:10,cursor:"pointer"}}>
                {[1,2,3,4].map(n=><span key={n} aria-hidden="true" style={{width:6,height:16,borderRadius:3,background:tones?TC(t.dark)[n]:t.fainter}}/>)}
              </button>
              {/* Dark/light toggle */}
              <button onClick={()=>setDark(d=>!d)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}
                style={{display:"grid",placeItems:"center",width:40,height:40,flexShrink:0,background:t.surface2,border:`1px solid ${t.border}`,borderRadius:10,color:t.text2,fontSize:17,cursor:"pointer"}}>
                {dark ? "☀" : "☾"}
              </button>
            </div>
          </div>
        </header>

        <main id="main" className="mpad" style={{flex:1,padding:"24px 20px 40px",maxWidth:1140,width:"100%",margin:"0 auto"}}>

          {/* ════ READER ════ */}
          {mode==="reader" && (
            <>
              <div style={{display:"flex",gap:10,marginBottom:12,flexWrap:"wrap"}}>
                <input style={S.inp} value={topicInput} onChange={e=>setTopicInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&generateArticle()} placeholder="Enter any topic…"/>
                <button id="gen-btn" style={S.btn} onClick={generateArticle} disabled={articleLoading||moreLoading}>
                  {articleLoading ? <Dots/> : sections.length ? "New passage" : "生成 Generate"}
                </button>
              </div>

              {(sections.length>0 || articleLoading) && (
                <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
                  <button onClick={()=>setShowPinyin(v=>!v)} style={S.toggle(showPinyin)} aria-pressed={showPinyin}>{showPinyin?"✓ ":""}Sounds</button>
                  <button onClick={()=>setShowGloss(v=>!v)} style={S.toggle(showGloss)} aria-pressed={showGloss}>{showGloss?"✓ ":""}Meanings</button>
                  <ToneKey/>
                </div>
              )}

              <div className="reader-layout">
                <div className="article-pane">
                  {articleLoading && (
                    <div style={{...S.card,textAlign:"center",padding:"32px 24px"}}>
                      <div style={{marginBottom:10}}><Dots/></div>
                      <div style={{color:t.faint,fontSize:15}}>Generating passage…</div>
                    </div>
                  )}
                  {articleError && !articleLoading && (
                    <div style={{background:dark?"#1A0E0E":"#FFF0F0",border:`1px solid ${dark?"#4A2020":"#E0A0A0"}`,borderRadius:14,padding:"16px 20px",color:dark?"#C06060":"#A02020",fontSize:15,lineHeight:1.7,marginBottom:12}}>
                      <strong>Couldn't write a passage.</strong>
                      <div style={{marginTop:6,fontSize:13,wordBreak:"break-all"}}>{articleError}</div>
                      <button onClick={generateArticle} style={{...S.btn,marginTop:10,fontSize:14,padding:"6px 14px"}}>Retry</button>
                    </div>
                  )}
                  {sections.map((sec,si)=>{
                    const isCollapsed = collapsed[si];
                    return (
                      <div key={si} className="fade-in" style={S.card}>
                        {/* Header row — always visible, click to collapse */}
                        <div role="button" tabIndex={0} aria-expanded={!isCollapsed} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();toggleCollapse(si);}}} onClick={()=>toggleCollapse(si)}
                          style={{display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer",marginBottom:isCollapsed?0:12}}>
                          <div>
                            {si>0 && <div className="label" style={{marginBottom:4}}>{sec.angle}</div>}
                            <span style={{fontSize:19,fontWeight:"bold",color:t.text}}>{sec.title_zh}</span>
                            <span style={{fontSize:13,color:t.muted,fontWeight:600,marginLeft:10}}>{sec.title_en}</span>
                          </div>
                          <span aria-hidden="true" style={{display:"grid",placeItems:"center",width:32,height:32,borderRadius:16,background:t.surface2,fontSize:13,color:t.text2,marginLeft:12,flexShrink:0}}>{isCollapsed ? "▸" : "▾"}</span>
                        </div>
                        {/* Collapsible body */}
                        {!isCollapsed && <>
                          <div style={{display:"flex",flexWrap:"wrap",alignItems:"flex-start",rowGap:6,wordBreak:"break-word"}}>
                            {attachPunct(sec.segments).map((seg,i)=>(
                              <SegSpan key={i} seg={seg} charMap={charMap} showPinyin={showPinyin} showGloss={showGloss}
                                isActive={panelState.word===seg.zh}
                                onClick={()=>handleSegClick(seg)}/>
                            ))}
                          </div>
                          <div style={{height:1,background:t.border,margin:"14px 0"}}/>
                          <div style={{fontSize:14,color:t.faint,lineHeight:1.8}}>{sec.body_en}</div>
                        </>}
                      </div>
                    );
                  })}
                  {sections.length>0 && !articleLoading && (
                    <div style={{display:"flex",gap:8,justifyContent:"center",marginTop:4,flexWrap:"wrap"}}>
                      <button onClick={loadMore} disabled={moreLoading} style={S.outBtn}>
                        {moreLoading ? <span><Dots/>&nbsp; Loading…</span> : "+ More"}
                      </button>
                      <button style={S.outBtn} onClick={()=>{
                        const allCollapsed = sections.every((_,i)=>collapsed[i]);
                        const next = {};
                        if (!allCollapsed) sections.forEach((_,i)=>next[i]=true);
                        setCollapsed(next);
                      }}>
                        {sections.every((_,i)=>collapsed[i]) ? "▸ Expand all" : "▾ Collapse all"}
                      </button>
                    </div>
                  )}
                  {!sections.length && !articleLoading && !articleError && (
                    <div className="fade-in" style={{...S.card,padding:"28px 24px"}}>
                      <div className="zh" aria-hidden="true" style={{fontSize:44,color:t.brand,lineHeight:1,marginBottom:12,textShadow:`0 0 18px ${t.brand}55`}}>阅</div>
                      <h1 style={{fontSize:24,fontWeight:700,color:t.text,marginBottom:6}}>Start here</h1>
                      <p style={{fontSize:16,color:t.text2,marginBottom:18,lineHeight:1.6}}>Read a short Chinese passage about anything you like. You don't need to know any Chinese yet.</p>
                      <ol className="ui" style={{listStyle:"none",display:"grid",gap:10,marginBottom:22}}>
                        {[["1","Pick a topic below, or type your own, and press Generate."],["2","Tap any word to hear it, see what it means, and how it's built."],["3","Press ☆ Save on words you want to keep. Practise writing them in 写 Write."]].map(([n,txt])=>(
                          <li key={n} style={{display:"flex",gap:12,alignItems:"flex-start",fontSize:15,color:t.text2,lineHeight:1.5}}>
                            <span aria-hidden="true" style={{display:"grid",placeItems:"center",width:26,height:26,flexShrink:0,borderRadius:13,background:t.accentBg,border:`1px solid ${t.accentBorder}`,color:t.accent,fontWeight:700,fontSize:13}}>{n}</span>{txt}
                          </li>
                        ))}
                      </ol>
                      <Label style={{marginBottom:10}}>Try a topic</Label>
                      <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                        {READER_SUGG.map(s=><button key={s} style={S.sugg} onClick={()=>{setTopicInput(s.split(" ")[0]); setTimeout(()=>document.getElementById("gen-btn")?.click(),0);}}><span className="zh" lang="zh-CN">{s.split(" ")[0]}</span> {s.split(" ").slice(1).join(" ")}</button>)}
                      </div>
                    </div>
                  )}
                </div>
                <div className={`info-pane${panelState.status==="idle"?" idle":""}`}>
                  <InfoPanel ps={panelState} charMap={charMap} source="reader" onClose={()=>setPanelState({status:"idle",char:null,word:null,segPinyin:null,detail:null})}/>
                </div>
              </div>
            </>
          )}

          {/* ════ PASTE ════ */}
          {mode==="paste" && (
            <>
              {!pasteData ? (
                <div style={{maxWidth:680}}>
                  <div style={{fontSize:15,color:t.faint,marginBottom:10,lineHeight:1.7}}>
                    Paste any Chinese text below. It will be split into clickable words with pinyin, and translated on the left.
                  </div>
                  <textarea
                    value={pasteInput}
                    onChange={e=>setPasteInput(e.target.value)}
                    placeholder="粘贴中文文本在这里…"
                    style={{...S.inp,width:"100%",height:140,resize:"vertical",display:"block",fontFamily:"'Noto Serif SC',serif",fontSize:16,lineHeight:1.8,marginBottom:10}}
                  />
                  <button style={S.btn} onClick={processPaste} disabled={pasteLoading||!pasteInput.trim()}>
                    {pasteLoading ? <Dots/> : "分析 Analyze"}
                  </button>
                  {pasteError && <div style={{marginTop:12,color:dark?"#C06060":"#A02020",fontSize:15}}>{pasteError}</div>}
                </div>
              ) : (
                <>
                  <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
                    <button onClick={()=>{setPasteData(null);setPasteInput("");}} style={S.outBtn}>← New text</button>
                    <button onClick={()=>setPastePinyin(v=>!v)} style={S.toggle(pastePinyin)} aria-pressed={pastePinyin}>{pastePinyin?"✓ ":""}Sounds</button>
                    <button onClick={()=>setPasteGloss(v=>!v)} style={S.toggle(pasteGloss)} aria-pressed={pasteGloss}>{pasteGloss?"✓ ":""}Meanings</button>
                    <ToneKey/>

                  </div>

                  <div className="reader-layout">
                    <div className="article-pane">
                      <div style={S.card}>
                        <div style={{display:"flex",gap:24,alignItems:"flex-start"}}>
                          <div style={{flex:"1 1 55%",minWidth:0}}>
                            <div className="label" style={{marginBottom:10}}>Chinese · 中文</div>
                            <div style={{display:"flex",flexWrap:"wrap",alignItems:"flex-start",rowGap:6,wordBreak:"break-word"}}>
                              {attachPunct(pasteData.segments).map((seg,i)=>(
                                <SegSpan key={i} seg={seg} charMap={pasteData.charMap} showPinyin={pastePinyin} showGloss={pasteGloss}
                                  isActive={pastePanel.word===seg.zh}
                                  onClick={()=>handlePasteClick(seg)}/>
                              ))}
                            </div>
                          </div>
                          <div style={{flex:"0 0 38%",minWidth:180,borderLeft:`1px solid ${t.border}`,paddingLeft:20}}>
                            <div className="label" style={{marginBottom:10}}>English</div>
                            <div style={{fontSize:15,color:t.faint,lineHeight:1.9}}>{pasteData.translation}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className={`info-pane${pastePanel.status==="idle"?" idle":""}`}>
                      <InfoPanel ps={pastePanel} charMap={pasteData.charMap} source="text" onClose={()=>setPastePanel({status:"idle",char:null,word:null,segPinyin:null,detail:null})}/>
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* ════ DICTIONARY ════ */}
          {mode==="write" && <WriteTab/>}
          {mode==="journey" && <JourneyTab onWord={handleWordClick}/>}
          {mode==="chat" && <ChatTab onWord={handleWordClick}/>}

          {mode==="dict" && (
            <div style={{maxWidth:700}}>
              <div style={{display:"flex",gap:10,marginBottom:20}}>
                <input style={S.inp} value={dictInput} onChange={e=>setDictInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&lookupDict()} placeholder="Chinese character/word, or English word…"/>
                <button style={S.btn} onClick={()=>lookupDict()} disabled={dictLoading}>
                  {dictLoading?<Dots/>:"查 Lookup"}
                </button>
              </div>
              {dictError && <div style={{background:dark?"#1A0E0E":"#FFF0F0",border:`1px solid ${dark?"#4A2020":"#E0A0A0"}`,borderRadius:8,padding:"12px 16px",color:dark?"#C06060":"#A02020",fontSize:15,marginBottom:12}}>{dictError}</div>}
              {dictResult && !dictLoading && (
                <div className="fade-in">
                  {dictResult.mode==="zh"
                    ? <DictZh d={dictResult} onLookup={w=>lookupDict(w)}/>
                    : <DictEn d={dictResult} onLookup={w=>lookupDict(w)}/>}
                </div>
              )}
              {!dictResult && !dictLoading && (
                <div style={{textAlign:"center",padding:"44px 20px"}}>
                  <div style={{fontSize:60,color:t.ghost,marginBottom:12,lineHeight:1}}>典</div>
                  <div style={{fontSize:15,color:t.faint,marginBottom:8,lineHeight:1.8}}>Chinese input → character dictionary</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:8,justifyContent:"center",marginBottom:14}}>
                    {DICT_SUGG_ZH.map(w=><button key={w} style={{...S.sugg,fontSize:18}} onClick={()=>lookupDict(w)}>{w}</button>)}
                  </div>
                  <div style={{fontSize:15,color:t.faint,marginBottom:8,lineHeight:1.8}}>English input → translations by meaning</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:8,justifyContent:"center"}}>
                    {DICT_SUGG_EN.map(w=><button key={w} style={S.sugg} onClick={()=>lookupDict(w)}>{w}</button>)}
                  </div>
                </div>
              )}
            </div>
          )}

        </main>
      </div>
    </Th.Provider>
  );
}
