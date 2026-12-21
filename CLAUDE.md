# Zìdiǎn

Personal Chinese-learning site. React 18 + Vite, hosted on Cloudflare Pages
(`zidian-hbx.pages.dev`), deployed automatically on push to `main`. Plans: `ROADMAP.md`.

## Rules from the owner
- Keep Reader, Text, Dictionary working as they do. New UI follows the Dec 2026 design
  (branch `feature/redesign`):
  - Keep it simple and clean: the header is just the glowing red 字 logo; tabs are plain
    uppercase text with a red underline (an icon bar at the bottom on phones).
  - Brand: the owner's colours in `src/shared.js` (ink-black/sage, red `#ec134d`, gold,
    cyan/green/blue). Chinese text is NOT coloured by tone (the owner cut that); the colours
    are used in the UI instead: red for the logo, main buttons, the selected word/tab and stroke
    animations; the gold→red→blue gradient ring on the topic input; colour blocks.
  - Tones are shown as tiny pitch lines after each syllable (`Sounds` / `ToneGlyph` in
    `src/components.jsx`), never as colours or standard pinyin tone marks.
  - Type: sans (`FONT_UI`) for English, `zh` class + `lang="zh-CN"` for Chinese. Section labels
    use the `.label` class / `Label` (gold, letter-spaced caps). No text under 12px.
  - Word panel order: word + sounds + Save, Parts, Definitions, Time period, Strokes (animated).
  - Clickable words are keyboard buttons; add a `SpeakButton` where a learner would want audio.
- Phones: tabs are a bottom bar; the word breakdown (`.info-pane`) is a sheet that slides up
  above it. Give new panes `className={`info-pane${idle ? " idle" : ""}`}` and an `onClose`.
- Always use the English-style pronunciation spelling (`sounds_like`, e.g. "nee how"),
  labeled "Sounds" in the UI (it used to say Pinyin). Never switch to standard pinyin. New features use it too.
- Reuse the clickable-word display (`SegSpan`) and breakdown panel (`InfoPanel`) for any new
  Chinese text.
- No user accounts; store data in localStorage.
- Work on a new git branch per feature. Never push to `main` until the owner says so.
  Pushing a feature branch is fine: Pages builds a preview at `<branch>.zidian-hbx.pages.dev`.
- New tabs must fit in the header on a phone screen.

## How it works
- Original app (Reader, Text, Dictionary) is in `src/App.jsx`. Shared pieces:
  `src/api.js` (Claude calls), `src/components.jsx` (`SegSpan`, `InfoPanel`),
  `src/shared.js` (theme, tone colours). New tabs live in `src/features/`.
- Word bank: `src/features/wordbank.js` (localStorage `zidian.wordbank.v1`).
- Journey to the West: original text from Wikisource, pre-broken-down at build time into
  `src/data/journey/ch<N>.json`. Rebuild: `node scripts/journey-extract.mjs 1 2 3`, then
  `node scripts/journey-annotate.mjs` (calls the Worker, ~4¢/page, resumable), then
  `node scripts/journey-build.mjs`. History cards and English titles are in journey-build.mjs.
- Chat: `src/features/ChatTab.jsx` talks only to a transport (`src/features/chat/transport.js`).
  A friends' room transport can be added there later.
- Claude is called through the proxy Worker in `worker/` (`zidian.yogiborg.workers.dev`,
  deploy with `cd worker && npx wrangler deploy`). The API key is a Worker secret.
- The Worker only answers requests from the site, its preview URLs and localhost
  (`ALLOWED_ORIGINS`), only for models in `ALLOWED_MODELS`, and caps `max_tokens` at 4000.
- The model is set once: `MODEL` in `src/api.js`. A new model must also be added to
  `ALLOWED_MODELS` in `worker/worker.js`.
- Local dev: `.env` with `VITE_API_URL=https://zidian.yogiborg.workers.dev`, then `npm run dev`.

## Gotchas
- If the site suddenly stops working, check first whether the model was retired.
- Current Claude models return a thinking block before the text: read only
  `content` blocks with `type === "text"`, never `content[0]`.
- Run independent API calls in parallel (`Promise.all`); the app used to be slow because
  they ran one after another with artificial delays.
