'use client'

// src/client.js
import { useConfig, useDocumentInfo, useForm } from "@payloadcms/ui";
import { useEffect, useRef, useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";

// ../packages/core/src/flag-strings.js
var FLAG_STRINGS = {
  hiddenTitle: "Hidden character",
  homoglyphTitle: "Look-alike letter",
  hiddenOne: "1 hidden character",
  hiddenMany: "{0} hidden characters",
  homoglyphOne: "1 look-alike letter",
  homoglyphMany: "{0} look-alike letters",
  show: "Show the next one",
  hiddenHint: "You can't see it in the text. Worth removing.",
  homoglyphHint: "Looks like a Latin letter but is a different character. Worth replacing.",
  homoglyphName: "{0} letter {1} (U+{2}), looks like Latin {3}"
};

// ../packages/core/src/bar.js
var CSS = `
.tox .aid-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 8px; border-top: 1px solid rgb(0 0 0 / .08);
  font: 13px/1.2 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; color: #111827; background: transparent; }
.tox .aid-bar.is-dark { color: #eceef1; border-top-color: rgb(255 255 255 / .1); }
.tox .aid-badge { --fg: #85888c; display: inline-flex; align-items: center; gap: 8px; height: 30px; padding: 0 12px; border-radius: 999px;
  background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / .06); font-weight: 500; white-space: nowrap; }
.tox .aid-bar.is-dark .aid-badge { background: rgb(255 255 255 / .06); box-shadow: none; }
.tox .aid-badge--high, .tox .aid-badge--mid { --fg: oklch(64.6% 0.222 41.116); }
.tox .aid-badge--low { --fg: oklch(62.7% 0.194 149.214); }
.tox .aid-bar.is-dark .aid-badge--high, .tox .aid-bar.is-dark .aid-badge--mid { --fg: oklch(75% 0.183 55.934); }
.tox .aid-bar.is-dark .aid-badge--low { --fg: oklch(79.2% 0.209 151.711); }
.tox .aid-badge--high .aid-badge__label { color: oklch(55.3% 0.195 38.402); }
.tox .aid-bar.is-dark .aid-badge--high .aid-badge__label { color: oklch(75% 0.183 55.934); }
.tox .aid-badge__dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--fg); }
.tox .aid-badge.is-busy .aid-badge__dot { animation: aid-pulse 1s ease-in-out infinite; }
.tox .aid-flags { --fg: oklch(57.7% 0.245 27.325); display: inline-flex; align-items: center; gap: 8px; height: 30px; padding: 0 12px; border: 0; border-radius: 999px;
  background: #fff; color: inherit; font: inherit; font-weight: 500; box-shadow: 0 0 0 1px rgb(0 0 0 / .06); cursor: pointer; white-space: nowrap; }
.tox .aid-flags:hover { box-shadow: 0 0 0 1px rgb(0 0 0 / .16); }
.tox .aid-flags:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.tox .aid-flags i { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--fg); }
.tox .aid-bar.is-dark .aid-flags { --fg: oklch(70.4% 0.191 22.216); background: rgb(255 255 255 / .06); box-shadow: none; }
.tox .aid-bar.is-dark .aid-flags:hover { background: rgb(255 255 255 / .12); }
@keyframes aid-pulse { 50% { opacity: .25; } }
.tox .aid-badge__meter { flex: none; width: 40px; height: 4px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--fg) 20%, transparent); }
.tox .aid-badge__meter i { display: block; height: 100%; border-radius: inherit; background: var(--fg); }
.tox .aid-views { display: inline-flex; flex: none; gap: 2px; padding: 2px; border-radius: 999px; background: rgb(0 0 0 / .04); }
.tox .aid-bar.is-dark .aid-views { background: rgb(255 255 255 / .05); }
.tox .aid-views button { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 26px; padding: 0; border: 0; border-radius: 999px;
  background: transparent; color: #6b7280; cursor: pointer; }
.tox .aid-views button:hover { color: #111827; }
.tox .aid-views button[aria-checked="true"] { background: #fff; color: #111827; box-shadow: 0 1px 2px 0 rgb(0 0 0 / .08); }
.tox .aid-bar.is-dark .aid-views button { color: #a3a6ab; }
.tox .aid-bar.is-dark .aid-views button:hover { color: #fff; }
.tox .aid-bar.is-dark .aid-views button[aria-checked="true"] { background: #4b4e53; color: #fff; box-shadow: none; }
.tox .aid-views button:focus-visible, .tox .aid-run:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
.tox .aid-spacer { flex: 1 1 auto; }
.tox .aid-when { color: #6b7280; white-space: nowrap; font-variant-numeric: tabular-nums; }
.tox .aid-bar.is-dark .aid-when { color: #a3a6ab; }
.tox .aid-run { height: 30px; padding: 0 14px; border: 0; border-radius: 999px; background: #fff; color: inherit; font: inherit; font-weight: 500;
  box-shadow: 0 0 0 1px rgb(0 0 0 / .08); cursor: pointer; white-space: nowrap; }
.tox .aid-run:hover:not(:disabled) { box-shadow: 0 0 0 1px rgb(0 0 0 / .16); }
.tox .aid-run:disabled { opacity: .6; cursor: default; }
.tox .aid-bar.is-dark .aid-run { background: rgb(255 255 255 / .08); box-shadow: none; }
@media (prefers-reduced-motion: reduce) { .aid-badge.is-busy .aid-badge__dot { animation: none; } }
.tox .aid-bar [hidden] { display: none; }
`;
var VIEW_ICONS = {
  highlight: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
  bars: '<path d="M17 5H3"/><path d="M21 12H8"/><path d="M21 19H8"/><path d="M3 12v7"/>',
  off: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>'
};
var VIEWS = ["highlight", "bars", "off"];
var VIEW_LABEL = { highlight: "Highlight passages", bars: "Side bars only", off: "Hide marks" };
var LEVEL = { ai: "high", unsure: "mid", human: "low" };
var el = (doc, tag, cls, attrs = {}) => Object.assign(doc.createElement(tag), cls ? { className: cls } : {}, attrs);
function createBar({ doc, scope = "", t: t2, onRun, onView, onFlags }) {
  const styleId = `aid-bar-style${scope ? `-${scope.replace(/\W/g, "")}` : ""}`;
  if (!doc.getElementById(styleId)) {
    doc.head.appendChild(el(doc, "style", "", { id: styleId, textContent: CSS.replaceAll(".tox ", scope ? `${scope} ` : "") }));
  }
  const bar = el(doc, "div", "aid-bar");
  const badge = el(doc, "span", "aid-badge");
  const dot = el(doc, "span", "aid-badge__dot");
  const label = el(doc, "span", "aid-badge__label");
  const meter = el(doc, "span", "aid-badge__meter");
  const fill = el(doc, "i");
  const flagsButton = el(doc, "button", "aid-flags", { type: "button", hidden: true });
  const views = el(doc, "div", "aid-views", { role: "radiogroup" });
  const when = el(doc, "span", "aid-when");
  const run = el(doc, "button", "aid-run", { type: "button" });
  meter.appendChild(fill);
  badge.append(dot, label, meter);
  views.setAttribute("aria-label", t2("Marks view"));
  const buttons = VIEWS.map((view) => {
    const button = el(doc, "button", "", { type: "button", title: t2(VIEW_LABEL[view]) });
    button.setAttribute("role", "radio");
    button.setAttribute("aria-label", t2(VIEW_LABEL[view]));
    button.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${VIEW_ICONS[view]}</svg>`;
    button.addEventListener("click", () => onView(view));
    views.appendChild(button);
    return button;
  });
  views.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const current = buttons.findIndex((b) => b.getAttribute("aria-checked") === "true");
    if (step && current >= 0) {
      event.preventDefault();
      const next = (current + step + VIEWS.length) % VIEWS.length;
      onView(VIEWS[next]);
      buttons[next].focus();
    }
  });
  run.addEventListener("click", () => onRun());
  flagsButton.addEventListener("click", () => onFlags?.());
  bar.append(badge, flagsButton, views, el(doc, "span", "aid-spacer"), when, run);
  function renderFlags(flags) {
    const hidden = flags?.hidden ?? 0;
    const homoglyph = flags?.homoglyph ?? 0;
    const parts = [];
    if (hidden > 0) {
      parts.push(hidden === 1 ? t2(FLAG_STRINGS.hiddenOne) : t2(FLAG_STRINGS.hiddenMany, hidden));
    }
    if (homoglyph > 0) {
      parts.push(homoglyph === 1 ? t2(FLAG_STRINGS.homoglyphOne) : t2(FLAG_STRINGS.homoglyphMany, homoglyph));
    }
    flagsButton.hidden = parts.length === 0;
    flagsButton.replaceChildren(el(doc, "i"), doc.createTextNode(parts.join(", ")));
    flagsButton.title = t2(FLAG_STRINGS.show);
  }
  function render(s) {
    bar.classList.toggle("is-dark", s.dark);
    bar.style.background = s.background || "";
    badge.className = `aid-badge${s.status === "ok" ? ` aid-badge--${LEVEL[s.kind] ?? "mid"}` : ""}${s.status === "busy" ? " is-busy" : ""}`;
    label.textContent = {
      idle: t2("AI check: not run yet"),
      busy: t2("Checking\u2026"),
      ok: t2("AI text {0}%", s.percent),
      stale: t2("Text changed since the check: recheck")
    }[s.status];
    meter.hidden = s.status !== "ok";
    fill.style.width = `${Math.max(2, s.percent ?? 0)}%`;
    views.hidden = s.status !== "ok";
    buttons.forEach((button, i) => {
      const on = VIEWS[i] === s.view;
      button.setAttribute("aria-checked", on ? "true" : "false");
      button.tabIndex = on ? 0 : -1;
    });
    when.hidden = !(s.checkedAt && s.status === "ok");
    when.textContent = s.checkedAt ? t2("Checked {0}", s.checkedAt.toLocaleString()) : "";
    renderFlags(s.flags);
    run.disabled = s.status === "busy";
    run.textContent = s.status === "idle" ? t2("Check for AI writing") : t2("Recheck");
  }
  return { el: bar, render, remove: () => bar.remove() };
}

// ../packages/core/src/marks.js
var RANK = { HUMAN: 1, UNSURE: 2, AI: 3 };
var KIND = { AI: "ai", UNSURE: "unsure", HUMAN: "human" };
var verdictOf = (win) => {
  const verdict = String(win?.verdict ?? "").toUpperCase();
  return RANK[verdict] ? verdict : null;
};
var kindOf = (win) => KIND[verdictOf(win)] ?? null;
var percent = (fraction) => Math.round(Math.min(1, Math.max(0, Number(fraction) || 0)) * 100);

// src/collect.js
var INLINE = /* @__PURE__ */ new Set(["text", "linebreak", "tab", "link", "autolink"]);
var SKIP = /* @__PURE__ */ new Set(["title", "slug", "email"]);
var clean = (s) => String(s ?? "").split(/\s+/).filter(Boolean).join(" ");
var isBlock = (n) => Array.isArray(n?.children) && !INLINE.has(n.type);
function inlineText(node) {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "linebreak" || node.type === "tab") return " ";
  return (node.children ?? []).map(inlineText).join("");
}
function lexicalLines(state) {
  const out = [];
  const walk = (node) => {
    const blocks = (node.children ?? []).filter(isBlock);
    if (blocks.length) {
      blocks.forEach(walk);
    } else if (node !== state.root) {
      out.push(clean(inlineText(node)));
    }
  };
  if (state?.root?.type === "root") walk(state.root);
  return out.filter(Boolean);
}
function collectLines(fields, data) {
  const out = [];
  for (const f of fields ?? []) {
    const v = f.name ? data?.[f.name] : data;
    if (f.type === "richText") {
      out.push(...lexicalLines(v));
    } else if ((f.type === "textarea" || f.type === "text" && !SKIP.has(f.name)) && typeof v === "string" && !f.hasMany) {
      out.push(...v.split("\n").map(clean).filter(Boolean));
    } else if (f.type === "tabs") {
      for (const tab of f.tabs ?? []) out.push(...collectLines(tab.fields, tab.name ? data?.[tab.name] : data));
    } else if (f.type === "array") {
      for (const row of Array.isArray(v) ? v : []) out.push(...collectLines(f.fields, row));
    } else if (f.type === "blocks") {
      for (const row of Array.isArray(v) ? v : []) {
        const block = (f.blocks ?? []).find((b) => b.slug === row?.blockType);
        if (block) out.push(...collectLines(block.fields, row));
      }
    } else if (f.fields && ["group", "row", "collapsible"].includes(f.type)) {
      out.push(...collectLines(f.fields, v ?? (f.name ? void 0 : data)));
    }
  }
  return out;
}
var EXCERPT = 400;
function passages(lines, data) {
  const out = [];
  for (const w of data?.windows ?? []) {
    const verdict = String(w?.verdict ?? "").toUpperCase();
    if (verdict !== "AI" && verdict !== "UNSURE") continue;
    let excerpt = (w.paragraphs ?? []).map((i) => lines[i]).filter(Boolean).join(" ");
    if (excerpt.length > EXCERPT) excerpt = `${excerpt.slice(0, EXCERPT).replace(/\s+\S*$/, "")}\u2026`;
    out.push({ verdict: verdict.toLowerCase(), words: w.words, score: Math.round((Number(w.score) || 0) * 100), excerpt });
  }
  return out;
}

// src/client.js
var SCOPE = ".aid-payload";
var t = (text, ...args) => String(text).replace(/\{(\d+)\}/g, (m, i) => i in args ? args[i] : m);
var LABEL = { ai: "Likely AI", unsure: "Unsure" };
var COLOR = { ai: "oklch(64.6% 0.222 41.116)", unsure: "oklch(76.9% 0.188 70.08)" };
function AiDetectorField() {
  const { config, getEntityConfig } = useConfig();
  const { collectionSlug, id } = useDocumentInfo();
  const form = useForm();
  const host = useRef(null);
  const bar = useRef(null);
  const state = useRef({ status: "idle", view: "highlight", kind: null, percent: 0, checkedAt: null, dark: false });
  const [report, setReport] = useState({ error: null, list: [], view: "highlight" });
  const lines = useRef([]);
  const draw = (patch) => {
    Object.assign(state.current, patch);
    bar.current?.render(state.current);
  };
  async function run() {
    const collection = getEntityConfig({ collectionSlug });
    const sent = collectNow();
    lines.current = sent;
    draw({ status: "busy" });
    setReport((r) => ({ ...r, error: null }));
    try {
      const response = await fetch(`${config.serverURL ?? ""}${config.routes.api}/${collectionSlug}/ai-detector`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, lines: sent })
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.data) throw new Error(body?.error || "The AI check failed. Try again later.");
      draw({ status: "ok", kind: kindOf(body.data) ?? "unsure", percent: percent(body.data.ai_fraction), checkedAt: /* @__PURE__ */ new Date() });
      setReport((r) => ({ ...r, error: null, list: passages(sent, body.data) }));
    } catch (e) {
      draw({ status: "idle" });
      setReport((r) => ({ ...r, error: e.message, list: [] }));
    }
    function collectNow() {
      return collectLines(collection?.fields, form.getData());
    }
  }
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    const doc = host.current.ownerDocument;
    const b = createBar({
      doc,
      scope: SCOPE,
      t,
      onRun: () => runRef.current(),
      onView: (view) => {
        draw({ view });
        setReport((r) => ({ ...r, view }));
      }
    });
    bar.current = b;
    host.current.prepend(b.el);
    draw({ dark: doc.documentElement.dataset.theme === "dark" });
    return () => b.remove();
  }, []);
  const shown = report.view !== "off";
  return jsxs("div", {
    className: "aid-payload field-type",
    ref: host,
    children: [
      report.error && jsx("p", { role: "alert", style: { color: "var(--theme-error-500)", margin: "8px 0 0" }, children: report.error }),
      state.current.status === "ok" && shown && (report.list.length === 0 ? jsx("p", { style: { margin: "8px 0 0" }, children: "No passage was flagged." }) : jsx("ul", {
        className: "aid-passages",
        style: { listStyle: "none", margin: "8px 0 0", padding: 0 },
        children: report.list.map(
          (p, i) => jsxs(
            "li",
            {
              style: { borderLeft: `3px solid ${COLOR[p.verdict]}`, padding: "2px 0 2px 8px", margin: "0 0 8px", fontSize: 13 },
              children: [
                jsx("strong", { children: LABEL[p.verdict] }),
                ` (${p.score}%, ${p.words} words)`,
                jsx("div", { style: { opacity: 0.8 }, children: p.excerpt })
              ]
            },
            i
          )
        )
      }))
    ]
  });
}
export {
  AiDetectorField
};
