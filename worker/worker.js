// Cloudflare Worker — API proxy for Zìdiǎn
// Deploy from this folder with:  npx wrangler deploy
// ANTHROPIC_API_KEY is stored as an encrypted secret on the Worker.

// Only these sites may use the proxy (stops strangers spending your API credit).
const ALLOWED_ORIGINS = [
  /^https:\/\/zidian-hbx\.pages\.dev$/,
  /^https:\/\/[a-z0-9-]+\.zidian-hbx\.pages\.dev$/, // Pages preview deploys
  /^http:\/\/localhost:\d+$/,                        // npm run dev
];
// Only these models, and at most this many output tokens per request.
const ALLOWED_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"];
const MAX_TOKENS_CAP = 4000;

const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin",
});

const json = (obj, status, origin) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...(origin ? corsHeaders(origin) : {}) },
  });

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = ALLOWED_ORIGINS.some((re) => re.test(origin));
    if (!allowed) return json({ error: { message: "Forbidden" } }, 403);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin) });
    }
    if (request.method !== "POST") {
      return json({ error: { message: "Method not allowed" } }, 405, origin);
    }

    try {
      const body = await request.json();
      if (!ALLOWED_MODELS.includes(body.model)) {
        return json({ error: { message: `Model not allowed: ${body.model}` } }, 400, origin);
      }
      body.max_tokens = Math.min(Number(body.max_tokens) || 1000, MAX_TOKENS_CAP);
      delete body.stream;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });

      return new Response(await response.text(), {
        status: response.status,
        headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
      });
    } catch (err) {
      return json({ error: { message: err.message } }, 500, origin);
    }
  },
};
