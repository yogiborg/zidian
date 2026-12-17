# Zìdiǎn roadmap

The idea that ties everything together is a **word bank**: words saved from anywhere
in the app, which the other features use.

## Ground rules
- Reader, Text, Dictionary and the styling stay exactly as they are.
- The English-style pronunciation spelling (`sounds_like`, e.g. "nee how") — the one
  labeled Pinyin — is used everywhere. Never standard pinyin. New features use it too.
- Any new Chinese text reuses the existing clickable-word display (`SegSpan`) and
  breakdown panel (`InfoPanel`).
- No user accounts. Data lives in the browser (localStorage) for now.
- One git branch per feature. Nothing goes to `main` until approved.
- New tabs must fit in the header on a phone: on phones tabs show only their character
  (阅 文 词 写 西 聊); desktop keeps the full labels.

## Code layout
- New features live in `src/features/`; shared theme + helpers in `src/shared.js`.
- `src/App.jsx` changes only where a feature plugs in (tab list, panel buttons).
- Each pushed branch gets a Cloudflare Pages preview link
  (`<branch>.zidian-hbx.pages.dev`), which the Worker already allows. Test there, approve,
  then merge to `main`.

---

## 1. Word bank + writing — branch `feature/word-bank`
- **☆ Save** on the breakdown panel and dictionary entries. Stores the word,
  pronunciation spelling, meaning, tone colours, where it came from and when.
  Shows ★ once saved. Storage: `localStorage["zidian.wordbank.v1"]` (`src/features/wordbank.js`).
- **✍ Write it**: hanzi-writer animates stroke order, then you trace with mouse or
  finger; wrong strokes get hints. Stroke data comes from the free hanzi-writer CDN
  (not the AI).
- **写 Write tab**: saved words with search and remove. **Practice** shows the
  spelling + meaning and you write from memory ("Hint" shows the outline). Mistakes are
  recorded; words you struggled with come first next time.

## 2. Journey to the West — branch `feature/journey` (on top of 1)
- **The real text, not a retelling**: the original 《西游记》 by Wu Cheng'en (public
  domain), word for word, sourced from Wikisource rather than typed from memory.
  Made easy by breaking it down, the way Chinese students study it (their 5th-grade
  lesson 《猴王出世》 is an excerpt of chapter 1).
- **西 tab**: flip pages (‹ › or swipe). Each page: 1–2 sentences of the original, every
  word clickable, then
  - a plain modern-Chinese version (also clickable),
  - a literal and a natural English translation,
  - notes on classical words and grammar (之, 乃, 曰…).
- Poems stay in, styled differently, with extra notes.
- All page data is pre-written in `src/data/journey.js` — reading a page never calls the AI.
  Tapping a word shows spelling/meaning/tone instantly; the full breakdown is fetched
  from the AI on first tap, as in other tabs.
- Remembers chapter + page.
- Each chapter ends with a short real-history card (e.g. Xuanzang's real journey to
  India, 629–645 AD).
- Chapters 1–3 of the original. Chapter 1 first, to review the format before 2 and 3.

## 3. Chat with Sun Wukong — branch `feature/chat` (on top of 1)
- **聊 tab**: chat in Chinese with Sun Wukong through the existing Worker. He speaks
  short, simple Chinese, in character. Each reply comes back already split into words
  (one request) so it's instantly clickable; optional English under each message.
- **Helper box**: type what you mean in English or mixed English/Chinese → get a
  suggested Chinese sentence with the pronunciation spelling, editable before sending.
- History saved in the browser, with a clear button.
- **Built for friends later, but not built now**: every message records its sender
  (you / Wukong / a future friend), and messages go through a small "transport" layer.
  Today it only talks to Wukong; a shared room link can be added later as a second
  transport without rewriting the chat screen.
