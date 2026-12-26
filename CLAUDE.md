# Zìdiǎn

Personal Chinese-learning site. React 18 + Vite, hosted on Cloudflare Pages
(`zidian-hbx.pages.dev`), deployed automatically on push to `main`. Plans: `ROADMAP.md`.

## Rules from the owner
- Keep Reader, Text, Dictionary and the styling exactly as they are.
- Always use the English-style pronunciation spelling (`sounds_like`, e.g. "nee how"),
  the one labeled Pinyin in the UI. Never switch to standard pinyin. New features use it too.
- Reuse the clickable-word display (`SegSpan`) and breakdown panel (`InfoPanel`) for any new
  Chinese text.
- No user accounts; store data in localStorage.
- Work on a new git branch per feature. Never push to `main` until the owner says so.
  Pushing a feature branch is fine: Pages builds a preview at `<branch>.zidian-hbx.pages.dev`.
- New tabs must fit in the header on a phone screen.

## Design (Dec 2026, branch `feature/content`)
- The look is the original design plus: Nunito (English) + Noto Sans SC (Chinese) from
  Google Fonts, rounded outlined pill buttons (`pill()` in `src/shared.js`), bigger text.
- No tone colours on Chinese text (owner found them distracting). Red marks only the main
  action, the selected word and the current tab. How to show tones is undecided: don't add
  tone words or new tone visuals without asking.
- Art-forward touches (animations, character art) are on hold until the owner asks.
- Navigation: logo, "Read" (Reader; Journey opens from the Reader home), and a "More" menu
  (Text, Dictionary, Write, Chat). Line icons from `src/icons.jsx`, never emoji.
- Only main actions are outlined (`pill(t,{primary:true})`); other buttons are quiet text.
- Word panel = `WordPane` in `src/components.jsx`: side panel on desktop (only after a tap),
  small bottom bar on phones that keeps the tapped word visible; "Details" expands it.
- No Save button: every opened word is added to the word bank automatically (Write uses it).
- Tapping a stroke box in the word panel opens the writing pad (no separate button).
- Pop-ups (`Modal`) render into document.body so they cover the screen even from the phone bar.
- Word lookups must never mention tones (no "rising tone" etc.).

## How it works
- Memory: `src/memory.js`. Everything ever loaded (passages, word explanations, Dictionary,
  Text results) is kept in IndexedDB with no limit, so nothing is generated twice; typing a
  topic you've read before reopens that passage. The Reader's Recently read list
  (localStorage) shows only the last 10 passages and 20 words, with no counter.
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
