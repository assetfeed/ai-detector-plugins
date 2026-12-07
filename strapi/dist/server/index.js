var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/server/index.js
var index_exports = {};
__export(index_exports, {
  default: () => index_default
});
module.exports = __toCommonJS(index_exports);

// src/server/client.js
var import_node_http = __toESM(require("node:http"));
var import_node_https = __toESM(require("node:https"));
var ENDPOINT = "https://api.assetfeed.com/api/v1/ai-detector/checks";
var USER_AGENT = "AI-Detector-by-AssetFeed-Strapi/0.1.0";
var MAX_CHARS = 2e5;
function isSafeEndpoint(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}
function send(url, headers, body) {
  return new Promise((resolve) => {
    const lib = new URL(url).protocol === "https:" ? import_node_https.default : import_node_http.default;
    const req = lib.request(url, { method: "POST", headers, timeout: 1e4 }, (res) => {
      const chunks = [];
      let size = 0;
      res.on("data", (c) => {
        size += c.length;
        size > 1e6 ? req.destroy() : chunks.push(c);
      });
      res.on("end", () => resolve([res.statusCode, Buffer.concat(chunks).toString("utf8")]));
    });
    const total = setTimeout(() => req.destroy(), 6e4);
    req.on("timeout", () => req.destroy());
    req.on("error", () => resolve([0, ""]));
    req.on("close", () => clearTimeout(total));
    req.end(body);
  });
}
var fail = (status, message) => [status, { error: { message } }];
async function check({ text, key, endpoint = ENDPOINT, send: transport = send }) {
  text = String(text ?? "").trim();
  if (text === "") {
    return [200, { data: { status: "too_short" } }];
  }
  if (text.length > MAX_CHARS) {
    return fail(413, "The text is too long to check.");
  }
  if (!key) {
    return fail(400, "Set ASSETFEED_API_KEY on the Strapi server (or the apiKey option of the ai-detector plugin).");
  }
  if (!isSafeEndpoint(endpoint)) {
    return fail(500, "The detector endpoint must be https.");
  }
  const [status, raw] = await transport(
    endpoint,
    { "X-Api-Token": key, "Content-Type": "application/json", Accept: "application/json", "User-Agent": USER_AGENT },
    JSON.stringify({ text })
  );
  let body = null;
  try {
    body = JSON.parse(raw);
  } catch {
  }
  const data = body?.data;
  if (status >= 200 && status < 300 && body?.success === true && data && typeof data.status === "string") {
    return [200, { data }];
  }
  if (status === 401) return fail(502, "AssetFeed rejected the API key.");
  if (status === 402) return fail(402, "Not enough credits for this check.");
  if (status === 422) return [200, { data: { status: "too_short" } }];
  if (status === 429) return fail(429, "Too many checks at once. Try again in a minute.");
  if (status === 503) return fail(503, "The detector is busy, try again in a minute.");
  return fail(502, "Could not reach the AI detector.");
}

// src/server/index.js
var UPDATE = "plugin::content-manager.explorer.update";
var LIMIT = 10;
var hits = /* @__PURE__ */ new Map();
var controller = ({ strapi }) => ({
  async check(ctx) {
    const { uid, text } = ctx.request.body ?? {};
    const model = typeof uid === "string" ? strapi.contentTypes[uid] : null;
    if (!model || uid.startsWith("admin::") || typeof text !== "string") {
      return ctx.badRequest("Unknown content type or missing text.");
    }
    const can = strapi.plugin("content-manager").service("permission-checker").create({ userAbility: ctx.state.userAbility, model: uid });
    if (can.cannot.update()) {
      return ctx.forbidden(`Missing ${UPDATE} for ${uid}.`);
    }
    const userId = ctx.state.user?.id ?? "anonymous";
    const now = Date.now();
    const recent = (hits.get(userId) ?? []).filter((t) => now - t < 6e4);
    hits.set(userId, recent);
    if (recent.length >= LIMIT) return ctx.tooManyRequests("Too many checks at once. Try again in a minute.");
    recent.push(now);
    const cfg = (name) => strapi.config.get(`plugin::ai-detector.${name}`);
    const [status, body] = await check({ text, key: cfg("apiKey") || process.env.ASSETFEED_API_KEY || "", endpoint: cfg("endpoint") || ENDPOINT });
    ctx.status = status;
    ctx.body = body;
  }
});
var index_default = {
  config: { default: { apiKey: "", endpoint: ENDPOINT } },
  controllers: { check: controller },
  routes: {
    admin: {
      type: "admin",
      routes: [
        {
          method: "POST",
          path: "/check",
          handler: "check.check",
          config: { policies: ["admin::isAuthenticatedAdmin"] }
        }
      ]
    }
  }
};
