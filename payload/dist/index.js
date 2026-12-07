// src/index.js
var API_URL = "https://api.assetfeed.com/api/v1/ai-detector/checks";
var MIN_WORDS = 50;
var MAX_WORDS = 3e4;
var MAX_LINES = 2e4;
var MAX_CHARS = 2e5;
var RATE_LIMIT = 10;
var hits = /* @__PURE__ */ new Map();
var USER_AGENT = "AI-Detector-by-AssetFeed-Payload/0.1.0";
var STATUS_TEXT = {
  401: "AssetFeed rejected the API key.",
  402: "Not enough AssetFeed credits.",
  422: "The text is too short to check.",
  429: "AssetFeed rate limit reached. Try again in a minute.",
  503: "The detector is busy. Try again in a minute."
};
var json = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
function endpointAllowed(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}
function originAllowed(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const own = [new URL(req.url).origin, req.payload.config.serverURL, ...req.payload.config.csrf ?? []];
  return own.includes(origin);
}
function throttled(userId, limit) {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < 6e4);
  if (recent.length >= limit) {
    hits.set(userId, recent);
    return true;
  }
  hits.set(userId, [...recent, now]);
  return false;
}
async function canEdit(req, slug, id) {
  if (!id) return false;
  const result = await req.payload.collections[slug].config.access.update({ req, id, data: void 0 });
  if (!result) return false;
  if (result === true) return true;
  const { totalDocs } = await req.payload.count({ collection: slug, where: { and: [{ id: { equals: id } }, result] }, overrideAccess: true });
  return totalDocs > 0;
}
function createHandler(slug, options = {}) {
  return async (req) => {
    if (!req.user) return json(401, { error: "Log in to check text." });
    if (!originAllowed(req)) return json(403, { error: "This request is not allowed." });
    let body;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: "The request body is not valid JSON." });
    }
    const id = body?.id === void 0 || body?.id === null || body?.id === "" ? void 0 : body.id;
    if (id !== void 0 && typeof id !== "string" && typeof id !== "number") return json(400, { error: "Invalid document id." });
    if (id === void 0 && !options.access) return json(403, { error: "Save the document once to check it." });
    const access = options.access ?? (({ req: r, collection, id: i }) => canEdit(r, collection, i));
    if (!await access({ req, collection: slug, id })) return json(403, { error: "You are not allowed to edit this document." });
    const lines = body?.lines;
    if (!Array.isArray(lines) || lines.length > MAX_LINES || lines.some((l) => typeof l !== "string")) {
      return json(400, { error: "Send the text as a list of lines." });
    }
    const text = lines.join("\n");
    if (text.length > MAX_CHARS) return json(413, { error: "The text is too long to check." });
    const words = text.split(/\s+/).filter(Boolean).length;
    if (words < MIN_WORDS) return json(422, { error: `The document has ${words} words of text. The detector needs at least ${MIN_WORDS}.` });
    if (words > MAX_WORDS) return json(422, { error: `The document has ${words} words of text. The detector accepts up to ${MAX_WORDS}.` });
    if (throttled(req.user.id, options.rateLimit ?? RATE_LIMIT)) return json(429, { error: "Too many checks at once. Try again in a minute." });
    const key = (process.env.ASSETFEED_API_KEY ?? "").trim();
    if (!key) return json(500, { error: "ASSETFEED_API_KEY is not set on the server." });
    const url = options.endpoint || process.env.ASSETFEED_API_ENDPOINT || API_URL;
    if (!endpointAllowed(url)) return json(500, { error: "The detector endpoint must be https (http only for localhost)." });
    let response;
    try {
      response = await fetch(url, {
        method: "POST",
        redirect: "manual",
        // a redirect would carry the key
        signal: AbortSignal.timeout(6e4),
        headers: { "Content-Type": "application/json", Accept: "application/json", "X-Api-Token": key, "User-Agent": USER_AGENT },
        body: JSON.stringify({ text })
      });
    } catch {
      return json(502, { error: "Could not reach the AssetFeed API." });
    }
    if (!response.ok) {
      return json(502, { error: STATUS_TEXT[response.status] ?? `AssetFeed API error (${response.status}).`, upstream: response.status });
    }
    const data = (await response.json().catch(() => null))?.data;
    if (!data || typeof data !== "object") return json(502, { error: "The AssetFeed API answered without a result." });
    if (data.status === "too_short") return json(422, { error: `The detector needs at least ${MIN_WORDS} words.` });
    if (data.status === "unsupported_language") return json(422, { error: "The detector supports English text only." });
    if (data.status !== "ok") return json(502, { error: "The detector could not score this text." });
    const { status, words: n, ai_fraction, unsure_fraction, verdict, windows } = data;
    return json(200, { data: { status, words: n, ai_fraction, unsure_fraction, verdict, windows } });
  };
}
var aiDetectorPlugin = (options) => (config) => {
  const slugs = options?.collections ?? [];
  return {
    ...config,
    collections: (config.collections ?? []).map((c) => {
      if (!slugs.includes(c.slug)) return c;
      return {
        ...c,
        fields: [
          ...c.fields,
          {
            name: "aiDetector",
            type: "ui",
            admin: { position: "sidebar", components: { Field: "payload-plugin-ai-detector/client#AiDetectorField" } }
          }
        ],
        endpoints: [...c.endpoints || [], { path: "/ai-detector", method: "post", handler: createHandler(c.slug, options) }]
      };
    })
  };
};
export {
  API_URL,
  MAX_WORDS,
  MIN_WORDS,
  aiDetectorPlugin,
  createHandler,
  endpointAllowed
};
