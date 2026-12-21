# Zìdiǎn

Personal Chinese-learning site. React 18 + Vite, hosted on Cloudflare Pages
(`zidian-hbx.pages.dev`), deployed automatically on push to `main`. Plans: `ROADMAP.md`.

## Rules from the owner
- Keep Reader, Text, Dictionary working as they do. New UI follows the Dec 2026 design
  (branch `feature/redesign`):
  - Brand: the owner's colours in `src/shared.js` (ink-black/sage background, red `#ec134d`).
    Don't replace them; text colours were only lightened/darkened to meet 4.5:1 contrast.
    Red is used sparingly: `t.brand` for the glowing 字 logo and glows, `t.btn` (white text)
    for primary buttons, `t.accent` for red text. Display toggles are neutral, not red.
  - Type: serif (`FONT_SERIF`) for English prose and headings, `zh` class + `lang="zh-CN"` for
    Chinese, `ui` class (sans) for small controls. Section labels use the `.label` class /
    `Label` component (gold, letter-spaced caps). No text under 12px.
  - Accessibility: tones never rely on colour alone (tone names/marks; `t.tones` lets users
    switch colours off); clickable words are keyboard buttons; add a `SpeakButton` wherever
    a learner would want to hear Chinese.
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
