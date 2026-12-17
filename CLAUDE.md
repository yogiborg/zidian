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

## How it works
- All the original app logic is in `src/App.jsx`; new features in `src/features/`,
  shared theme/helpers in `src/shared.js`.
- Claude is called through the proxy Worker in `worker/` (`zidian.yogiborg.workers.dev`,
  deploy with `cd worker && npx wrangler deploy`). The API key is a Worker secret.
- The Worker only answers requests from the site, its preview URLs and localhost
  (`ALLOWED_ORIGINS`), only for models in `ALLOWED_MODELS`, and caps `max_tokens` at 4000.
- The model is set once: `MODEL` in `src/App.jsx`. A new model must also be added to
  `ALLOWED_MODELS` in `worker/worker.js`.
- Local dev: `.env` with `VITE_API_URL=https://zidian.yogiborg.workers.dev`, then `npm run dev`.

## Gotchas
- If the site suddenly stops working, check first whether the model was retired.
- Current Claude models return a thinking block before the text: read only
  `content` blocks with `type === "text"`, never `content[0]`.
- Run independent API calls in parallel (`Promise.all`); the app used to be slow because
  they ran one after another with artificial delays.
