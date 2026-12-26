import { useState, useRef, useCallback, useEffect } from "react";
import { getWord, putWord, markOpened, recentWords, listPassages, savePassage, getPassage, findPassageByTopic, getDict, putDict, getPaste, putPaste, clearRecent, useMemoryVersion } from "./memory.js";
import { TC, DARK, LIGHT, Th, useT, isChinese, isChineseText, pill } from "./shared.js";
import { WordActions } from "./features/WordActions.jsx";
import { callAPI, callAPIText, fetchWordDetail } from "./api.js";
import { Dots, Sec, SegSpan, WordPane, SpeakButton } from "./components.jsx";
import { Refresh, Plus, ChevronDown, ChevronRight, ChevronUp, Sun, Moon, Book, ArrowLeft, Check } from "./icons.jsx";
import { saveWord } from "./features/wordbank.js";
import WriteTab from "./features/WriteTab.jsx";
import JourneyTab from "./features/JourneyTab.jsx";
import ChatTab from "./features/ChatTab.jsx";

/* ── Global CSS ───────────────────────────────────────────────────── */
const globalCSS = (t) => `
  *{box-sizing:border-box;margin:0;padding:0;}
  body{background:${t.bg};}
  /* Fonts: Nunito for English; Chinese characters fall through to Noto Sans SC */
  *{font-family:'Nunito','Noto Sans SC',system-ui,sans-serif!important;}
  button:hover:not(:disabled){background-color:${t.surface2}!important;}
  @keyframes sheetUp{from{transform:translateY(100%)}to{transform:none}}
  button:focus-visible{outline:2px solid ${t.accent};outline-offset:2px;}
  input::placeholder,textarea::placeholder{color:${t.muted};}
  input:focus{border-color:${t.accent} !important;outline:none;}
  textarea:focus{border-color:${t.accent} !important;outline:none;}
  button:disabled{opacity:0.4;cursor:not-allowed;}
  ::-webkit-scrollbar{width:5px;}
  ::-webkit-scrollbar-track{background:${t.bg};}
  ::-webkit-scrollbar-thumb{background:${t.scrollThumb};border-radius:3px;}
  @keyframes pulse{0%,100%{opacity:.35}50%{opacity:1}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes fadeIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
  @keyframes toastIn{from{opacity:0;transform:translateX(-50%) translateY(8px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
  .dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:${t.accent};animation:pulse 1.2s ease-in-out infinite;}
  .dot:nth-child(2){animation-delay:.2s}.dot:nth-child(3){animation-delay:.4s}
  .fade-in{animation:fadeIn .2s ease both;}
  .reader-layout{display:flex;gap:20px;align-items:flex-start;}
  .info-pane{flex:0 0 340px;position:sticky;top:20px;background:${t.surface};border-radius:18px;padding:22px;max-height:calc(100vh - 40px);overflow-y:auto;}
  .article-pane{flex:1 1 auto;max-width:780px;min-width:0;}
  .paste-cols{display:flex;gap:24px;align-items:flex-start;}
  .paste-en{flex:0 0 38%;min-width:0;}
  .paste-zh{flex:1 1 55%;min-width:0;}
  @media(max-width:700px){
    .reader-layout,.paste-cols{flex-direction:column;}
    .article-pane,.paste-en,.paste-zh{width:100%!important;flex:none!important;}
    .mpad{padding:12px 10px!important;}
    .article-pane{max-width:none;}
  }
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
    <div style={{fontSize:13,letterSpacing:"0.2em",color:t.gold,textTransform:"uppercase",marginBottom:7,fontFamily:"monospace"}}>{label}</div>
    {children}
  </div>;
}

function DictZh({ d, onLookup }) {
  const t = useT();
  return (
    <div style={{background:t.surface,border:`1px solid ${t.border}`,borderRadius:8,padding:"22px 24px"}}>
      <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:4}}><div style={{fontSize:50,fontWeight:"bold",lineHeight:1.1,color:t.text}}>{d.word}</div><SpeakButton text={d.word}/></div>
      {d.traditional&&d.traditional!==d.word&&<div style={{fontSize:15,color:t.faint,marginBottom:4}}>Traditional: {d.traditional}</div>}
      {d.sounds_like&&<div style={{fontSize:18,color:t.text2,fontFamily:"monospace",marginBottom:10}}>"{d.sounds_like}"</div>}
      <WordActions zh={d.word} source="dict" sounds={d.sounds_like||""} meaning={d.meanings?.[0]?.definition||""} tones={{}}/>

      {d.components?.length>0&&<DictSec label="Character Breakdown">
        {d.components.map((c,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:10,background:t.bg,borderRadius:4,padding:"6px 10px",marginBottom:4}}>
            <span style={{fontSize:22,minWidth:24,color:t.text}}>{c.char}</span>
            <span style={{fontSize:14,color:t.faint,minWidth:52,fontFamily:"monospace"}}>{c.sounds_like||c.pinyin}</span>
            <span style={{fontSize:15,color:t.muted}}>{c.meaning}</span>
          </div>
        ))}
      </DictSec>}

      {d.construction&&<DictSec label="Character Construction">
        <div style={{fontSize:15,color:t.text3,lineHeight:1.8}}>{d.construction}</div>
      </DictSec>}

      {d.meanings?.length>0&&<DictSec label="Definitions">
        {d.meanings.map((m,i)=>(
          <div key={i} style={{marginBottom:14,paddingBottom:14,borderBottom:`1px solid ${t.surface2}`}}>
            <span style={{display:"inline-block",background:t.goldBg,borderRadius:3,color:t.gold,fontSize:13,padding:"2px 6px",marginRight:8,fontFamily:"monospace"}}>{m.part_of_speech}</span>
            <span style={{fontSize:16,color:t.text2,lineHeight:1.6}}>{m.definition}</span>
            {m.example_zh&&<div style={{marginTop:7,paddingLeft:12,borderLeft:`2px solid ${t.border}`}}>
              <div style={{fontSize:16,letterSpacing:"0.04em",marginBottom:2,color:t.text}}>{m.example_zh}</div>
              {(m.example_sounds_like||m.example_pinyin)&&<div style={{fontSize:14,color:t.faint,marginBottom:2,fontFamily:"monospace"}}>{m.example_sounds_like||m.example_pinyin}</div>}
              <div style={{fontSize:15,color:t.muted}}>{m.example_en}</div>
            </div>}
          </div>
        ))}
      </DictSec>}

      {d.etymology&&<DictSec label="Etymology">
        <div style={{fontSize:15,color:t.text3,lineHeight:1.8}}>{d.etymology}</div>
      </DictSec>}

      {d.related_words?.length>0&&<DictSec label="Related Words">
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:8}}>
          {d.related_words.map((w,i)=>(
            <div key={i} onClick={()=>onLookup&&onLookup(w.word)}
              onMouseEnter={e=>e.currentTarget.style.borderColor=t.accentBorder}
              onMouseLeave={e=>e.currentTarget.style.borderColor=t.border}
              style={{background:t.bg,border:`1px solid ${t.border}`,borderRadius:6,padding:"9px 11px",cursor:"pointer",transition:"border-color 0.15s"}}>
              <div style={{fontSize:22,marginBottom:2,color:t.text}}>{w.word}</div>
              <div style={{fontSize:14,color:t.faint,marginBottom:3,fontFamily:"monospace"}}>{w.sounds_like||w.pinyin}</div>
              <div style={{fontSize:14,color:t.muted,lineHeight:1.4}}>{w.meaning}</div>
            </div>
          ))}
        </div>
      </DictSec>}

      {d.cultural_note&&<DictSec label="Cultural Note">
        <div style={{fontSize:15,color:t.text3,lineHeight:1.8}}>{d.cultural_note}</div>
      </DictSec>}
    </div>
  );
}

function DictEn({ d, onLookup }) {
  const t = useT();
  return (
    <div style={{background:t.surface,border:`1px solid ${t.border}`,borderRadius:8,padding:"22px 24px"}}>
      <div style={{fontSize:38,fontWeight:"bold",lineHeight:1.1,marginBottom:4,color:t.text}}>{d.english_word}</div>
      <div style={{fontSize:14,color:t.faint,letterSpacing:"0.1em",textTransform:"uppercase",marginBottom:18}}>English → Chinese</div>
      {d.entries?.map((entry,ei)=>(
        <div key={ei} style={{marginBottom:22,paddingBottom:22,borderBottom:`1px solid ${t.border}`}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
            <span style={{display:"inline-block",background:t.goldBg,borderRadius:3,color:t.gold,fontSize:13,padding:"2px 6px",fontFamily:"monospace"}}>{entry.part_of_speech}</span>
            <span style={{fontSize:16,color:t.text2}}>{entry.meaning_en}</span>
          </div>
          {entry.chinese_translations?.map((tr,ti)=>(
            <div key={ti}
              onClick={()=>onLookup&&onLookup(tr.word)}
              onMouseEnter={e=>e.currentTarget.style.borderLeftColor=t.accent}
              onMouseLeave={e=>e.currentTarget.style.borderLeftColor=t.border}
              style={{background:t.bg,borderRadius:6,padding:"12px 14px",marginBottom:8,cursor:"pointer",borderLeft:`3px solid ${t.border}`,transition:"border-left-color 0.15s"}}>
              <div style={{display:"flex",alignItems:"baseline",gap:12,marginBottom:4,flexWrap:"wrap"}}>
                <span style={{fontSize:26,fontWeight:"bold",color:t.text}}>{tr.word}</span>
                <span style={{fontSize:16,color:t.muted}}>{tr.pinyin}</span>
                {tr.sounds_like&&<span style={{fontSize:15,color:t.text2,fontFamily:"monospace"}}>"{tr.sounds_like}"</span>}
              </div>
              {tr.literal_meaning&&<div style={{fontSize:15,color:t.faint,marginBottom:5}}>lit. "{tr.literal_meaning}"</div>}
              {tr.example_zh&&<div style={{paddingLeft:10,borderLeft:`2px solid ${t.border}`,marginBottom:4}}>
                <div style={{fontSize:15,letterSpacing:"0.04em",marginBottom:2,color:t.text}}>{tr.example_zh}</div>
                {(tr.example_sounds_like||tr.example_pinyin)&&<div style={{fontSize:14,color:t.faint,marginBottom:2,fontFamily:"monospace"}}>{tr.example_sounds_like||tr.example_pinyin}</div>}
                <div style={{fontSize:15,color:t.muted}}>{tr.example_en}</div>
              </div>}
              {tr.notes&&<div style={{fontSize:14,color:t.faint,marginTop:4}}>↳ {tr.notes}</div>}
            </div>
          ))}
        </div>
      ))}
      {d.usage_note&&(
        <div style={{background:t.bg,borderRadius:6,padding:"12px 14px",border:`1px solid ${t.border}`}}>
          <div style={{fontSize:13,letterSpacing:"0.2em",color:t.gold,textTransform:"uppercase",marginBottom:6,fontFamily:"monospace"}}>Usage Note</div>
          <div style={{fontSize:15,color:t.text3,lineHeight:1.7}}>{d.usage_note}</div>
        </div>
      )}
    </div>
  );
}

/* ── Style helpers (theme-dependent) ─────────────────────────────── */
function makeS(t) {
  return {
    inp: {background:t.inputBg,border:`1px solid ${t.border}`,borderRadius:999,color:t.text,padding:"10px 18px",fontSize:16,fontFamily:"inherit",flex:1,minWidth:0},
    btn: pill(t, { primary: true }),
    outBtn: pill(t),
    toggle: (on) => pill(t, { on, size: "sm" }),
    sugg: pill(t, { size: "sm" }),
    card: {background:t.surface,borderRadius:18,padding:"24px 26px",marginBottom:14},
  };
}

const DICT_SUGG_ZH = ["水","龙","爱","学","冰","心"];
const DICT_SUGG_EN = ["can","light","time","know"];

// Everything you've read and looked up, so you can go back to it instantly. Collapsed by default.
function RecentPanel({ currentId, onPassage, onWord, defaultOpen }) {
  const t = useT();
  useMemoryVersion();
  const [open, setOpen] = useState(!!defaultOpen);
  const passages = listPassages();
  const words = recentWords();
  if (!passages.length && !words.length) return null;
  const row = { display:"flex", alignItems:"baseline", gap:10, width:"100%", textAlign:"left", background:"none", border:"none", borderRadius:10, padding:"9px 10px", cursor:"pointer", color:t.text };
  return (
    <div style={{marginBottom:14}}>
      <button onClick={()=>setOpen(o=>!o)} aria-expanded={open}
        style={{display:"flex",alignItems:"center",gap:8,background:"none",border:"none",borderRadius:10,padding:"6px 4px",cursor:"pointer",color:t.text,fontSize:16,fontWeight:700}}>
        <span style={{color:t.muted,display:"flex"}}>{open ? <ChevronDown size={18}/> : <ChevronRight size={18}/>}</span>Recently read
        
      </button>
      {open && (
        <div className="fade-in" style={{background:t.surface,border:`1px solid ${t.border2}`,borderRadius:18,padding:"14px 14px 10px",marginTop:6}}>
          {passages.length>0 && <>
            <div style={{fontSize:13,color:t.muted,letterSpacing:"0.1em",textTransform:"uppercase",margin:"2px 10px 4px"}}>Passages</div>
            <div style={{maxHeight:260,overflowY:"auto"}}>
              {passages.map(p=>(
                <button key={p.id} style={row} onClick={()=>onPassage(p)}>
                  <span style={{fontSize:18,fontWeight:700,flexShrink:0}}>{p.title_zh}</span>
                  <span style={{fontSize:14,color:t.text2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.title_en}</span>
                  <span style={{marginLeft:"auto",fontSize:13,color:p.id===currentId?t.accent:t.muted,flexShrink:0}}>{p.id===currentId ? "reading now" : p.topic}</span>
                </button>
              ))}
            </div>
          </>}
          {words.length>0 && <>
            <div style={{fontSize:13,color:t.muted,letterSpacing:"0.1em",textTransform:"uppercase",margin:"12px 10px 8px"}}>Words</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:8,padding:"0 8px"}}>
              {words.map(w=>(
                <button key={w.zh} style={{...pill(t,{size:"sm"}),display:"flex",gap:8,alignItems:"baseline"}} onClick={()=>onWord(w)} title={w.meaning}>
                  <span style={{fontSize:17,color:t.text}}>{w.zh}</span><span style={{color:t.muted,fontSize:13}}>{w.sounds}</span>
                </button>
              ))}
            </div>
          </>}
          <div style={{textAlign:"right",marginTop:10}}>
            <button onClick={()=>{ clearRecent(); }}
              style={{background:"none",border:"none",borderRadius:8,color:t.muted,fontSize:13,cursor:"pointer",padding:"4px 8px"}}>Clear list</button>
          </div>
        </div>
      )}
    </div>
  );
}

// On/off switch for Pinyin / English: filled when on, plain when off.
function Toggle({ on, onClick, children }) {
  const t = useT();
  return (
    <button onClick={onClick} aria-pressed={on}
      style={{...pill(t,{on,size:"sm"}),display:"inline-flex",alignItems:"center",gap:6,color:on?t.text:t.muted}}>
      {on && <Check size={15}/>}{children}
    </button>
  );
}

// The other sections, tucked into one menu so the Reader stays the focus.
const MORE = [["paste","文","Text","Paste your own Chinese"],["dict","词","Dictionary","Look up a word"],["write","写","Write","Practise writing words you've opened"],["chat","聊","Chat","Talk with the Monkey King"]];
function MoreMenu({ mode, setMode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = MORE.find(m => m[0] === mode);
  useEffect(() => {
    if (!open) return;
    const off = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", off); document.addEventListener("touchstart", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("touchstart", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={ref} style={{position:"relative"}}>
      <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} aria-haspopup="menu"
        style={{...pill(t,{size:"sm"}),display:"inline-flex",alignItems:"center",gap:6,border:`1.5px solid ${current?t.accent:"transparent"}`,color:current?t.accent:t.text2,fontWeight:700}}>
        {current ? current[2] : "More"}<ChevronDown size={16}/>
      </button>
      {open && (
        <div role="menu" className="fade-in" style={{position:"absolute",right:0,top:"calc(100% + 8px)",zIndex:100,minWidth:250,background:t.surface,border:`1px solid ${t.border}`,borderRadius:16,padding:6,boxShadow:"0 12px 32px #0008"}}>
          {MORE.map(([id,zh,lbl,desc])=>(
            <button key={id} role="menuitem" onClick={()=>{setMode(id);setOpen(false);}}
              style={{display:"flex",alignItems:"center",gap:12,width:"100%",textAlign:"left",background:mode===id?t.surface2:"transparent",border:"none",borderRadius:12,padding:"10px 12px",cursor:"pointer",color:t.text}}>
              <span style={{fontSize:20,width:24,textAlign:"center",color:mode===id?t.accent:t.text2}}>{zh}</span>
              <span><span style={{display:"block",fontSize:16,fontWeight:700}}>{lbl}</span><span style={{display:"block",fontSize:13,color:t.muted}}>{desc}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Journey to the West, offered on the Reader home as a book to continue.
function JourneyCard({ onOpen }) {
  const t = useT();
  let pos = { chapter: 1, page: 0 };
  try { pos = { ...pos, ...JSON.parse(localStorage.getItem("zidian.journey.v1") || "{}") }; } catch {}
  const started = pos.chapter > 1 || pos.page > 0;
  return (
    <button onClick={onOpen}
      style={{display:"flex",alignItems:"center",gap:16,width:"100%",textAlign:"left",background:t.surface,border:"none",borderRadius:18,padding:"16px 20px",marginBottom:14,cursor:"pointer",color:t.text}}>
      <span style={{display:"grid",placeItems:"center",width:46,height:46,borderRadius:12,background:t.accent+"1f",color:t.accent,flexShrink:0}}><Book size={22}/></span>
      <span style={{flex:1,minWidth:0}}>
        <span style={{display:"block",fontSize:18,fontWeight:800}}>西游记 <span style={{fontWeight:600,color:t.text2}}>Journey to the West</span></span>
        <span style={{display:"block",fontSize:14,color:t.muted,marginTop:2}}>{started ? `Continue · Chapter ${pos.chapter}, page ${pos.page + 1}` : "The original novel, broken down word by word"}</span>
      </span>
      <ChevronRight size={20} style={{color:t.muted}}/>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════ */
export default function Zidian() {
  const [dark, setDark] = useState(true);
  const t = dark ? DARK : LIGHT;
  const S = makeS(t);

  const [mode, setMode] = useState("reader");
  const [toast, setToast] = useState(null);

  /* ── reader state ── */
  // The site opens on the Recently read list, not the last passage.
  const [topicInput, setTopicInput] = useState("");
  const [currentTopic, setCurrentTopic] = useState("");
  const [sections, setSections] = useState([]);
  const [charMap, setCharMap] = useState({});
  const [passageId, setPassageId] = useState(null);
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
      const p = getWord(zh)
        .then(saved => saved || fetchWordDetail(zh).then(d => { putWord(zh, d); return d; }))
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

  // Remember the passage you're reading (and everything added to it).
  useEffect(() => {
    if (passageId && sections.length) savePassage({ id: passageId, topic: currentTopic, sections, charMap });
  }, [passageId, sections, charMap, currentTopic]);

  // Reopen a passage you've read before: instant, no AI call.
  const openPassage = async (summary) => {
    const p = summary.sections ? summary : await getPassage(summary.id);
    if (!p?.sections) return;
    bgFetchActive.current = false;
    setPassageId(p.id);
    setSections(p.sections); setCharMap(p.charMap || {}); setCurrentTopic(p.topic); setTopicInput(p.topic);
    usedAngles.current = p.sections.map(s => s.angle);
    setCollapsed({}); setArticleError(null);
    setPanelState({status:"idle",char:null,word:null,segPinyin:null,detail:null});
    window.scrollTo({ top: 0 });
  };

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
    const saved = await findPassageByTopic(topicInput);
    if (saved && saved.id !== passageId) { openPassage(saved); return; }
    setArticleLoading(true); setSections([]); setCharMap({}); setArticleError(null);
    setPanelState({status:"idle",char:null,word:null,segPinyin:null,detail:null});
    usedAngles.current = []; detailCache.current = {}; setCollapsed({});
    bgFetchActive.current = false;
    try {
      const seed = Math.floor(Math.random()*99999);
      const { art, charData } = await generateSection(topicInput, [], seed);
      if (!art.segments?.length) throw new Error("No segments returned — try again.");
      usedAngles.current = [art.angle];
      setPassageId(String(Date.now()));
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
    markOpened(seg.zh, seg.sounds_like);
    if (cache.current[key]) {
      setPanel({status:"done",char:firstCh,word:seg.zh,segPinyin:seg.pinyin,segSounds:seg.sounds_like||"",detail:cache.current[key]});
      saveWord({ zh: seg.zh, sounds: seg.sounds_like || cache.current[key]?.sounds_like || "", meaning: cache.current[key]?.definitions?.[0]?.definition || "" });
      return;
    }
    setPanel({status:"loading-detail",char:firstCh,word:seg.zh,segPinyin:seg.pinyin,segSounds:seg.sounds_like||"",detail:null});
    try {
      const detail = await getDetail(key, cache);
      setPanel({status:"done",char:firstCh,word:seg.zh,segPinyin:seg.pinyin,segSounds:seg.sounds_like||"",detail});
      saveWord({ zh: seg.zh, sounds: seg.sounds_like || detail?.sounds_like || "", meaning: detail?.definitions?.[0]?.definition || "" });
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
    setPastePanel({status:"idle",char:null,word:null,segPinyin:null,detail:null});
    pasteDetailCache.current = {};
    const savedPaste = await getPaste(zhText);
    if (savedPaste) { setPasteError(null); setPasteData(savedPaste); return; }
    setPasteLoading(true); setPasteData(null); setPasteError(null);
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
      const result = { segments, charMap:charData, translation:translation.trim(), original:zhText };
      setPasteData(result); putPaste(zhText, result);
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
    const savedDict = await getDict(word);
    if (savedDict) { setDictError(null); setDictResult(savedDict); return; }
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
      setDictResult(data); putDict(word, data);
    } catch(e) { setDictError("Lookup failed — " + (e.message||"try again.")); }
    setDictLoading(false);
  };

  /* ═══════════ RENDER ═══════════ */
  return (
    <Th.Provider value={t}>
      <style>{globalCSS(t)}</style>

      {/* Copy toast */}
      {toast && (
        <div style={{position:"fixed",bottom:24,left:"50%",transform:"translateX(-50%)",background:t.accent,color:"#fff",borderRadius:20,padding:"7px 18px",fontSize:15,fontFamily:"Georgia,serif",zIndex:9999,pointerEvents:"none",animation:"toastIn .2s ease both",whiteSpace:"nowrap"}}>
          {toast}
        </div>
      )}

      <div style={{fontFamily:"'Georgia','Noto Serif SC',serif",background:t.bg,color:t.text,minHeight:"100vh",display:"flex",flexDirection:"column"}}>

        {/* Header */}
        <div className="hdr" style={{background:t.bg,borderBottom:`1px solid ${t.border2}`,padding:"10px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
          <button onClick={()=>setMode("reader")} aria-label="Zìdiǎn, home" title="Zìdiǎn"
            style={{background:"none",border:"none",borderRadius:10,padding:"2px 6px",cursor:"pointer",lineHeight:1}}>
            <span style={{fontSize:34,color:t.accent,fontWeight:800,textShadow:`0 0 16px ${t.accent}55`}}>字</span>
          </button>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <button onClick={()=>setMode("reader")} aria-current={mode==="reader"||mode==="journey"?"page":undefined}
              style={{...pill(t,{size:"sm"}),border:`1.5px solid ${mode==="reader"||mode==="journey"?t.accent:"transparent"}`,color:mode==="reader"||mode==="journey"?t.accent:t.text2,fontWeight:700}}>Read</button>
            <MoreMenu mode={mode} setMode={setMode}/>
            <button onClick={()=>setDark(d=>!d)} aria-label={dark?"Light mode":"Dark mode"} title={dark?"Light mode":"Dark mode"}
              style={{display:"grid",placeItems:"center",width:40,height:40,background:"transparent",border:"none",borderRadius:20,color:t.muted,cursor:"pointer"}}>
              {dark ? <Sun size={19}/> : <Moon size={19}/>}
            </button>
          </div>
        </div>

        <div className="mpad" style={{flex:1,padding:"18px 20px",maxWidth:1140,width:"100%",margin:"0 auto"}}>

          {/* ════ READER ════ */}
          {mode==="reader" && (
            <>
              <div style={{display:"flex",gap:10,marginBottom:12,flexWrap:"wrap"}}>
                <input style={S.inp} value={topicInput} onChange={e=>setTopicInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&generateArticle()} placeholder="Enter any topic…"/>
                <button style={S.btn} onClick={generateArticle} disabled={articleLoading||moreLoading}>
                  {articleLoading ? <Dots/> : sections.length ? <span style={{display:"inline-flex",alignItems:"center",gap:7}}><Refresh size={16}/>New</span> : "Generate"}
                </button>
              </div>

              {!sections.length && !articleLoading && <JourneyCard onOpen={()=>setMode("journey")}/>}
              <RecentPanel key={sections.length ? "reading" : "home"} defaultOpen={!sections.length && !articleLoading} currentId={passageId} onPassage={openPassage}
                onWord={(w)=>handleWordClick({zh:w.zh, sounds_like:w.sounds}, detailCache, setPanelState, false)} />

              {(sections.length>0 || articleLoading) && (
                <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
                  <Toggle on={showPinyin} onClick={()=>setShowPinyin(v=>!v)}>Pinyin</Toggle>
                  <Toggle on={showGloss} onClick={()=>setShowGloss(v=>!v)}>English</Toggle>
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
                    <div style={{background:dark?"#1A0E0E":"#FFF0F0",border:`1px solid ${dark?"#4A2020":"#E0A0A0"}`,borderRadius:8,padding:"16px 20px",color:dark?"#C06060":"#A02020",fontSize:15,lineHeight:1.7,marginBottom:12}}>
                      <strong>Generation failed.</strong>
                      <div style={{marginTop:6,fontFamily:"monospace",fontSize:14,wordBreak:"break-all"}}>{articleError}</div>
                      <button onClick={generateArticle} style={{...pill(t,{primary:true,size:"sm"}),marginTop:10}}>Retry</button>
                    </div>
                  )}
                  {sections.map((sec,si)=>{
                    const isCollapsed = collapsed[si];
                    return (
                      <div key={si} className="fade-in" style={S.card}>
                        {/* Header row — always visible, click to collapse */}
                        <div onClick={()=>toggleCollapse(si)}
                          style={{display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer",marginBottom:isCollapsed?0:12}}>
                          <div>
                            {si>0 && <div style={{fontSize:13,color:t.muted,letterSpacing:"0.1em",textTransform:"uppercase",marginBottom:4}}>{sec.angle}</div>}
                            <span style={{fontSize:27,fontWeight:700,color:t.text}}>{sec.title_zh}</span>
                            <span style={{display:"block",fontSize:14,color:t.muted,letterSpacing:"0.1em",textTransform:"uppercase",marginTop:4}}>{sec.title_en}</span>
                          </div>
                          <span style={{color:t.muted,marginLeft:12,flexShrink:0}}>{isCollapsed ? <ChevronRight size={20}/> : <ChevronDown size={20}/>}</span>
                        </div>
                        {/* Collapsible body */}
                        {!isCollapsed && <>
                          <div style={{lineHeight:showGloss?3.8:showPinyin?3.1:2.2,letterSpacing:"0.05em",wordBreak:"break-word"}}>
                            {sec.segments.map((seg,i)=>(
                              <SegSpan key={i} seg={seg} charMap={charMap} showPinyin={showPinyin} showGloss={showGloss}
                                isActive={panelState.word===seg.zh}
                                onClick={()=>handleSegClick(seg)}/>
                            ))}
                          </div>
                          <div style={{height:1,background:t.border,margin:"14px 0"}}/>
                          <div style={{fontSize:17,color:t.text2,lineHeight:1.7}}>{sec.body_en}</div>
                        </>}
                      </div>
                    );
                  })}
                  {sections.length>0 && !articleLoading && (
                    <div style={{display:"flex",gap:8,justifyContent:"center",marginTop:4,flexWrap:"wrap"}}>
                      <button onClick={loadMore} disabled={moreLoading} style={S.outBtn}>
                        {moreLoading ? <span><Dots/>&nbsp; Loading…</span> : <span style={{display:"inline-flex",alignItems:"center",gap:6}}><Plus size={16}/>Read more</span>}
                      </button>
                      <button style={S.outBtn} onClick={()=>{
                        const allCollapsed = sections.every((_,i)=>collapsed[i]);
                        const next = {};
                        if (!allCollapsed) sections.forEach((_,i)=>next[i]=true);
                        setCollapsed(next);
                      }}>
                        {sections.every((_,i)=>collapsed[i]) ? <span style={{display:"inline-flex",alignItems:"center",gap:6}}><ChevronDown size={16}/>Expand all</span> : <span style={{display:"inline-flex",alignItems:"center",gap:6}}><ChevronUp size={16}/>Collapse all</span>}
                      </button>
                    </div>
                  )}
                </div>
                <WordPane ps={panelState} charMap={charMap} source="reader" onClose={()=>setPanelState({status:"idle",char:null,word:null,segPinyin:null,detail:null})}/>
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
                    style={{...S.inp,width:"100%",height:140,resize:"vertical",display:"block",fontFamily:"'Noto Serif SC',serif",fontSize:18,lineHeight:1.8,marginBottom:10}}
                  />
                  <button style={S.btn} onClick={processPaste} disabled={pasteLoading||!pasteInput.trim()}>
                    {pasteLoading ? <Dots/> : "分析 Analyze"}
                  </button>
                  {pasteError && <div style={{marginTop:12,color:dark?"#C06060":"#A02020",fontSize:15}}>{pasteError}</div>}
                </div>
              ) : (
                <>
                  <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
                    <button onClick={()=>{setPasteData(null);setPasteInput("");}} style={{...S.outBtn,display:"inline-flex",alignItems:"center",gap:6}}><ArrowLeft size={16}/>New text</button>
                    <Toggle on={pastePinyin} onClick={()=>setPastePinyin(v=>!v)}>Pinyin</Toggle>
                    <Toggle on={pasteGloss} onClick={()=>setPasteGloss(v=>!v)}>English</Toggle>

                  </div>

                  <div className="reader-layout">
                    <div className="article-pane">
                      <div style={S.card}>
                        <div style={{display:"flex",gap:24,alignItems:"flex-start"}}>
                          <div style={{flex:"1 1 55%",minWidth:0}}>
                            <div style={{fontSize:13,letterSpacing:"0.2em",color:t.faint,textTransform:"uppercase",marginBottom:10,fontFamily:"monospace"}}>中文</div>
                            <div style={{lineHeight:pasteGloss?3.8:pastePinyin?3.1:2.2,letterSpacing:"0.05em",wordBreak:"break-word"}}>
                              {pasteData.segments.map((seg,i)=>(
                                <SegSpan key={i} seg={seg} charMap={pasteData.charMap} showPinyin={pastePinyin} showGloss={pasteGloss}
                                  isActive={pastePanel.word===seg.zh}
                                  onClick={()=>handlePasteClick(seg)}/>
                              ))}
                            </div>
                          </div>
                          <div style={{flex:"0 0 38%",minWidth:180,borderLeft:`1px solid ${t.border}`,paddingLeft:20}}>
                            <div style={{fontSize:13,letterSpacing:"0.2em",color:t.faint,textTransform:"uppercase",marginBottom:10,fontFamily:"monospace"}}>English</div>
                            <div style={{fontSize:17,color:t.text2,lineHeight:1.8}}>{pasteData.translation}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <WordPane ps={pastePanel} charMap={pasteData.charMap} source="text" onClose={()=>setPastePanel({status:"idle",char:null,word:null,segPinyin:null,detail:null})}/>
                  </div>
                </>
              )}
            </>
          )}

          {/* ════ DICTIONARY ════ */}
          {mode==="write" && <WriteTab/>}
          {mode==="journey" && <>
            <button onClick={()=>setMode("reader")} style={{...S.outBtn,display:"inline-flex",alignItems:"center",gap:6,marginBottom:10,paddingLeft:6}}><ArrowLeft size={16}/>Reader</button>
            <JourneyTab onWord={handleWordClick}/>
          </>}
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
                    {DICT_SUGG_ZH.map(w=><button key={w} style={{...S.sugg,fontSize:20}} onClick={()=>lookupDict(w)}>{w}</button>)}
                  </div>
                  <div style={{fontSize:15,color:t.faint,marginBottom:8,lineHeight:1.8}}>English input → translations by meaning</div>
                  <div style={{display:"flex",flexWrap:"wrap",gap:8,justifyContent:"center"}}>
                    {DICT_SUGG_EN.map(w=><button key={w} style={S.sugg} onClick={()=>lookupDict(w)}>{w}</button>)}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </Th.Provider>
  );
}
