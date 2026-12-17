// Chat plumbing. The chat screen only talks to a "transport", never to the AI directly.
//
// Today there is one transport: WukongTransport (a chat with Sun Wukong via the Worker).
// Later, a RoomTransport can be added for chatting with friends through a shared room link:
// it would implement the same send(), plus subscribe() to receive friends' messages
// (e.g. via a Cloudflare Durable Object). The chat screen and message format stay the same.
import { callAPI } from "../../api.js";

/*
  Message format (same for every transport):
  {
    id: "m_…",
    room: "wukong",                                   // later: a shared room id
    from: { id: "me" | "wukong" | <friend id>, name: "…", kind: "me" | "bot" | "friend" },
    zh: "你好！",                                      // the Chinese text
    seg: [[word, sounds, gloss, tones], …],            // clickable words (sounds = English-style spelling)
    en: "Hello!",                                     // translation
    ts: 1734300000000
  }
*/

export const ME = { id: "me", name: "You", kind: "me" };
export const WUKONG = { id: "wukong", name: "孙悟空", kind: "bot" };
export const newId = () => "m_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const SEG_RULES = `Each "seg" splits that Chinese text into words, in order, so that joining the words reproduces the text exactly (punctuation is its own item with "" for the other fields). Each item is [WORD, SOUNDS, GLOSS, TONES]:
- SOUNDS: English-style pronunciation respelling, NOT pinyin, syllables joined by hyphens: 你好 "nee-how", 图书馆 "too-shoo-gwahn", 水 "shway", 什么 "shun-muh".
- GLOSS: 1-3 English words.
- TONES: one digit per character (1-4, 0 = neutral), citation tones, e.g. 你好 "33".`;

const WUKONG_SYSTEM = `You are Sun Wukong (孙悟空), the Monkey King from Journey to the West, chatting with an English-speaking beginner who is learning Chinese.
Stay in character: proud, cheeky, playful, brave, loyal to your master Tang Seng (唐僧); you call yourself 俺老孙 sometimes; you love peaches and your golden-hoop staff (金箍棒); you can do 72 transformations and somersault 108,000 li.
Speak ONLY simple Chinese (HSK 1-3 words, short sentences, 1-3 sentences per reply). Keep the conversation going: react to what the student said and often ask them a simple question back. If the student makes a mistake, you may gently show the correct way in a few words, still in Chinese.
Output only raw JSON, no markdown.`;

// Wukong's opening line, pre-written so starting a chat never waits on the AI.
export const GREETING = {
  zh: "俺老孙来也！你好，你叫什么名字？",
  seg: [["俺", "ahn", "I (old-style)", "3"], ["老孙", "laow-swun", "Old Sun (me)", "31"], ["来", "lie", "come", "2"], ["也", "yeh", "(exclamation)", "3"], ["！", "", "", ""],
        ["你好", "nee-how", "hello", "33"], ["，", "", "", ""], ["你", "nee", "you", "3"], ["叫", "jyow", "be called", "4"], ["什么", "shun-muh", "what", "20"], ["名字", "ming-dz", "name", "20"], ["？", "", "", ""]],
  en: "Old Sun is here! Hello — what's your name?",
};

export const WukongTransport = {
  room: "wukong",
  partner: WUKONG,

  // Sends the student's text; returns the student's message (made clickable) and Wukong's reply.
  async send(text, history) {
    const transcript = history.slice(-16).map((m) => `${m.from.kind === "me" ? "Student" : "Wukong"}: ${m.zh}`).join("\n");
    const r = await callAPI(
      `Conversation so far:\n${transcript || "(none)"}\n\nStudent now says: ${text}\n\nReply as Wukong. Return JSON:
{"you": {"seg": [...], "en": "English meaning of what the student said"},
 "reply": {"zh": "your reply in simple Chinese", "seg": [...], "en": "English translation of your reply"}}
"you.seg" splits the student's text exactly as written (even if it has mistakes or English words; English words are their own items with "" sounds).
${SEG_RULES}`,
      WUKONG_SYSTEM,
      3000
    );
    const now = Date.now();
    return {
      mine: { id: newId(), room: this.room, from: ME, zh: text, seg: r.you?.seg || [[text, "", "", ""]], en: r.you?.en || "", ts: now },
      replies: [{ id: newId(), room: this.room, from: WUKONG, zh: r.reply?.zh || "", seg: r.reply?.seg || [], en: r.reply?.en || "", ts: now + 1 }],
    };
  },
};

// Helper: turn English (or a mix of English and Chinese) into a suggested Chinese sentence.
export async function suggestChinese(text, history) {
  const last = history.slice(-4).map((m) => `${m.from.kind === "me" ? "Student" : "Wukong"}: ${m.zh}`).join("\n");
  return callAPI(
    `A beginner student is chatting in Chinese and wants to say this (English or mixed English/Chinese):
"${text}"
${last ? `Recent chat for context:\n${last}\n` : ""}Write what they mean as ONE natural but simple Chinese sentence (HSK 1-3 where possible).
Return JSON: {"zh": "the Chinese sentence", "sounds": "English-style pronunciation respelling of the whole sentence, NOT pinyin, syllables joined by hyphens within words, e.g. 'nee-how, wo jyow ...'", "en": "back-translation into English"}`,
    "You are a friendly Chinese tutor. Output only raw JSON, no markdown.",
    1000
  );
}
