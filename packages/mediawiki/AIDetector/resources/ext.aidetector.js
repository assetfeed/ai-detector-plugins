(() => {
  // ../core/src/api.js
  var DEFAULT_ENDPOINT = "https://api.assetfeed.com/api/v1/ai-detector/checks";
  var ERRORS = {
    401: "The AI check needs a valid AssetFeed API key.",
    402: "Not enough credits for this check.",
    429: "Too many checks at once. Try again in a minute.",
    503: "The detector is busy, try again in a minute."
  };
  function errorLinks(source) {
    const utm = `utm_source=${source}&utm_medium=plugin`;
    return {
      401: { text: "Get an API key", href: `https://assetfeed.com/api-keys?${utm}` },
      402: { text: "See plans", href: `https://assetfeed.com/pricing?${utm}` }
    };
  }
  var DetectorError = class extends Error {
    constructor(status, message) {
      super(message || "");
      this.status = status;
    }
  };
  async function requestCheck({ text, endpoint = DEFAULT_ENDPOINT, apiKey = "", unreachable = "Could not reach the AI detector." }) {
    var _a;
    let response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", ...apiKey ? { "X-Api-Token": apiKey } : {} },
        body: JSON.stringify({ text })
      });
    } catch (e) {
      throw new DetectorError(0, unreachable);
    }
    const body = await response.json().catch(() => null);
    if (!response.ok || !(body == null ? void 0 : body.success)) {
      throw new DetectorError(response.status, ((_a = body == null ? void 0 : body.error) == null ? void 0 : _a.message) || (body == null ? void 0 : body.message));
    }
    return body.data;
  }
  function isDark(el2) {
    const [r, g, b] = (getComputedStyle(el2).color.match(/\d+(\.\d+)?/g) || [0, 0, 0]).map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140;
  }

  // ../core/src/flag-strings.js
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
  var CHARACTER_NAMES = {
    "00AD": "Soft hyphen (invisible)",
    "061C": "Arabic text-direction mark",
    "1680": "Ogham space",
    "180E": "Invisible Mongolian vowel separator",
    "2000": "Wide space (en quad)",
    "2001": "Wide space (em quad)",
    "2002": "Wide space (en)",
    "2003": "Wide space (em)",
    "2004": "Narrow space (three-per-em)",
    "2005": "Narrow space (four-per-em)",
    "2006": "Narrow space (six-per-em)",
    "2007": "Number-width space (figure space)",
    "2008": "Punctuation-width space",
    "2009": "Thin space",
    "200A": "Hair space",
    "200B": "Zero-width space",
    "200C": "Zero-width non-joiner",
    "200D": "Zero-width joiner",
    "200E": "Text-direction mark (left-to-right)",
    "200F": "Text-direction mark (right-to-left)",
    "2028": "Line separator",
    "2029": "Paragraph separator",
    "202A": "Text-direction control (left-to-right)",
    "202B": "Text-direction control (right-to-left)",
    "202C": "Text-direction control (end)",
    "202D": "Text-direction override (left-to-right)",
    "202E": "Text-direction override (right-to-left)",
    "202F": "Narrow no-break space",
    "205F": "Medium space",
    "2060": "Invisible word joiner",
    "2061": "Invisible function sign",
    "2062": "Invisible multiplication sign",
    "2063": "Invisible separator",
    "2064": "Invisible plus sign",
    "2066": "Text-direction isolate (left-to-right)",
    "2067": "Text-direction isolate (right-to-left)",
    "2068": "Text-direction isolate (automatic)",
    "2069": "Text-direction isolate (end)",
    "3000": "Full-width space (ideographic)",
    FEFF: "Zero-width no-break space (byte order mark)"
  };
  var RANGE_NAMES = {
    tag: "Invisible tag character ({0})",
    variation: "Variation selector (invisible)"
  };

  // ../core/src/bar.js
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
    flagsButton.addEventListener("click", () => onFlags == null ? void 0 : onFlags());
    bar.append(badge, flagsButton, views, el(doc, "span", "aid-spacer"), when, run);
    function renderFlags(flags) {
      var _a, _b;
      const hidden = (_a = flags == null ? void 0 : flags.hidden) != null ? _a : 0;
      const homoglyph = (_b = flags == null ? void 0 : flags.homoglyph) != null ? _b : 0;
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
      var _a, _b;
      bar.classList.toggle("is-dark", s.dark);
      bar.style.background = s.background || "";
      badge.className = `aid-badge${s.status === "ok" ? ` aid-badge--${(_a = LEVEL[s.kind]) != null ? _a : "mid"}` : ""}${s.status === "busy" ? " is-busy" : ""}`;
      label.textContent = {
        idle: t2("AI check: not run yet"),
        busy: t2("Checking\u2026"),
        ok: t2("AI text {0}%", s.percent),
        stale: t2("Text changed since the check: recheck")
      }[s.status];
      meter.hidden = s.status !== "ok";
      fill.style.width = `${Math.max(2, (_b = s.percent) != null ? _b : 0)}%`;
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

  // ../core/src/card.js
  var CSS2 = `
.aid-card { --fg: oklch(64.6% 0.222 41.116); --text: oklch(55.3% 0.195 38.402); --tint: color-mix(in srgb, oklch(64.6% 0.222 41.116) 15%, transparent);
  position: fixed; z-index: 1400; box-sizing: border-box; width: 224px; padding: 12px 14px; border-radius: 14px; background: #fff; color: #111827;
  box-shadow: 0 12px 32px -10px rgb(0 0 0 / .22), 0 2px 6px rgb(0 0 0 / .06), 0 0 0 1px rgb(0 0 0 / .04);
  font: 14px/1.2 ui-sans-serif, system-ui, sans-serif; pointer-events: none; animation: aid-card-in .12s ease-out; }
.aid-card.is-above { transform: translateY(-100%); animation-name: aid-card-in-above; }
@keyframes aid-card-in { from { opacity: 0; transform: translateY(-2px); } }
@keyframes aid-card-in-above { from { opacity: 0; transform: translateY(calc(-100% + 2px)); } }
.aid-card--unsure { --fg: oklch(82.8% 0.189 84.429); --text: oklch(55.5% 0.163 48.998); --tint: color-mix(in srgb, oklch(82.8% 0.189 84.429) 22%, transparent); }
.aid-card--human { --fg: oklch(62.7% 0.194 149.214); --text: oklch(52.7% 0.154 150.069); --tint: color-mix(in srgb, oklch(72.3% 0.219 149.579) 12%, transparent); }
.aid-card.is-dark { --fg: oklch(75% 0.183 55.934); --text: oklch(75% 0.183 55.934); --tint: color-mix(in srgb, oklch(75% 0.183 55.934) 17%, transparent);
  background: #1f2125; color: #eceef1; box-shadow: 0 12px 32px -10px rgb(0 0 0 / .7), 0 0 0 1px rgb(255 255 255 / .06); }
.aid-card.is-dark.aid-card--unsure { --fg: oklch(82.8% 0.189 84.429); --text: oklch(87.9% 0.169 91.605); --tint: color-mix(in srgb, oklch(82.8% 0.189 84.429) 16%, transparent); }
.aid-card.is-dark.aid-card--human { --fg: oklch(79.2% 0.209 151.711); --text: oklch(79.2% 0.209 151.711); --tint: color-mix(in srgb, oklch(79.2% 0.209 151.711) 13%, transparent); }
.aid-card--hidden, .aid-card--homoglyph { width: 272px; max-width: calc(100vw - 16px); }
.aid-card--hidden .aid-card__label, .aid-card--homoglyph .aid-card__label { white-space: nowrap; }
.aid-card--hidden, .aid-card--homoglyph { --fg: oklch(57.7% 0.245 27.325); --text: oklch(50.5% 0.213 27.518); --tint: color-mix(in srgb, oklch(57.7% 0.245 27.325) 14%, transparent); }
.aid-card.is-dark.aid-card--hidden, .aid-card.is-dark.aid-card--homoglyph { --fg: oklch(70.4% 0.191 22.216); --text: oklch(70.4% 0.191 22.216); --tint: color-mix(in srgb, oklch(70.4% 0.191 22.216) 20%, transparent); }
.aid-card__head { display: flex; align-items: center; gap: 8px; }
.aid-card__icon { display: inline-flex; flex: none; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 6px; background: var(--tint); color: var(--text); }
.aid-card__label { font-weight: 600; }
.aid-card__words { margin-left: auto; font-size: 12px; color: #5b6472; font-variant-numeric: tabular-nums; white-space: nowrap; }
.aid-card.is-dark .aid-card__words { color: #85888c; }
.aid-card__meter { height: 6px; margin-top: 12px; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--fg) 18%, transparent); }
.aid-card__meter i { display: block; height: 100%; border-radius: inherit; background: var(--fg); }
.aid-card__share { display: flex; align-items: center; gap: 6px; margin: 8px 0 0; font-size: 12px; font-weight: 500; color: #4b5563; font-variant-numeric: tabular-nums; }
.aid-card.is-dark .aid-card__share { color: #c5c8cc; }
.aid-card__name { margin: 8px 0 0; font-size: 12px; font-weight: 500; line-height: 1.35; color: #4b5563; overflow-wrap: anywhere; }
.aid-card.is-dark .aid-card__name { color: #c5c8cc; }
.aid-card__hint { margin: 6px 0 0; font-size: 12px; line-height: 1.35; color: #5b6472; }
.aid-card.is-dark .aid-card__hint { color: #a3a6ab; }
.aid-card__dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--fg); }
@media (prefers-reduced-motion: reduce) { .aid-card { animation: none; } }
`;
  var ICONS = {
    ai: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
    human: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    hidden: '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    homoglyph: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    unsure: '<circle cx="12" cy="12" r="10"/><path d="M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5"/><path d="M12 17h.01"/>'
  };
  var escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function createCard(dark) {
    if (!document.getElementById("aid-card-style")) {
      const style = document.createElement("style");
      style.id = "aid-card-style";
      style.textContent = CSS2;
      document.head.appendChild(style);
    }
    const el2 = document.createElement("div");
    el2.setAttribute("aria-hidden", "true");
    el2.hidden = true;
    document.body.appendChild(el2);
    const show = (card) => {
      if (!card) {
        el2.hidden = true;
        return;
      }
      el2.className = `aid-card aid-card--${card.kind}${card.above ? " is-above" : ""}${dark() ? " is-dark" : ""}`;
      el2.style.left = `${card.left}px`;
      el2.style.top = `${card.top}px`;
      el2.innerHTML = `<div class="aid-card__head"><span class="aid-card__icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[card.kind]}</svg></span><span class="aid-card__label">${escape(card.label)}</span><span class="aid-card__words">${escape(card.words)}</span></div>` + (card.fill === null ? "" : `<div class="aid-card__meter"><i style="width:${Math.max(card.fill, 2)}%"></i></div>`) + (card.name ? `<p class="aid-card__name">${escape(card.name)}</p>` : "") + (card.hint ? `<p class="aid-card__hint">${escape(card.hint)}</p>` : "") + (card.share ? `<p class="aid-card__share"><span class="aid-card__dot"></span>${escape(card.share)}</p>` : "");
      el2.hidden = false;
    };
    return { show, remove: () => el2.remove() };
  }

  // ../core/src/hidden.js
  var HIDDEN = /^[\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Zs}]$/u;
  var EMOJI = /^\p{Extended_Pictographic}$/u;
  var LETTER_OR_MARK = /^[\p{L}\p{M}]$/u;
  var LATIN = /^\p{Script=Latin}$/u;
  var WORD_CHAR = /^[\p{L}\p{M}\p{N}\p{Cf}]$/u;
  var PAIRS = {
    Cyrillic: ["\u0430a", "\u0435e", "\u043Eo", "\u0440p", "\u0441c", "\u0443y", "\u0445x", "\u0456i", "\u0458j", "\u0455s", "\u0501d", "\u04CFl", "\u051Bq", "\u051Dw", "\u0410A", "\u0412B", "\u0415E", "\u041AK", "\u041CM", "\u041DH", "\u041EO", "\u0420P", "\u0421C", "\u0422T", "\u0425X"],
    Greek: ["\u03BFo", "\u03B1a", "\u03B5e", "\u03B9i", "\u03BAk", "\u03BDv", "\u03C1p", "\u03C4t", "\u03C5u", "\u03C7x", "\u0391A", "\u0392B", "\u0395E", "\u0396Z", "\u0397H", "\u0399I", "\u039AK", "\u039CM", "\u039DN", "\u039FO", "\u03A1P", "\u03A4T", "\u03A5Y", "\u03A7X"]
  };
  var LOOK_ALIKE = new Map(Object.entries(PAIRS).flatMap(([script, list]) => list.map((pair) => [pair[0], { script, latin: pair[1] }])));
  var hex = (cp) => cp.toString(16).toUpperCase().padStart(4, "0");
  function hiddenName(cp) {
    const key = hex(cp);
    if (CHARACTER_NAMES[key]) {
      return CHARACTER_NAMES[key];
    }
    if (cp >= 917504 && cp <= 917631) {
      const low = cp - 917504;
      return RANGE_NAMES.tag.replace("{0}", low > 32 && low < 127 ? String.fromCharCode(low) : `U+${key}`);
    }
    if (cp >= 65024 && cp <= 65039 || cp >= 917760 && cp <= 917999) {
      return RANGE_NAMES.variation;
    }
    return FLAG_STRINGS.hiddenTitle;
  }
  function isHidden(ch, cp, prev, next) {
    const space = cp === 32 || cp === 160;
    if (space || !(HIDDEN.test(ch) || cp >= 917760 && cp <= 917999 || cp >= 917504 && cp <= 917631)) {
      return false;
    }
    if (cp >= 126976 && cp <= 129791 && /^\p{Cn}$/u.test(ch)) {
      return false;
    }
    if (cp === 8205 && (EMOJI.test(prev) || EMOJI.test(next))) {
      return false;
    }
    if ((cp === 8204 || cp === 8205) && LETTER_OR_MARK.test(prev) && LETTER_OR_MARK.test(next) && !LATIN.test(prev) && !LATIN.test(next)) {
      return false;
    }
    return true;
  }
  function findSuspicious(text) {
    const chars = [];
    for (let i = 0; i < text.length; ) {
      const cp = text.codePointAt(i);
      const ch = String.fromCodePoint(cp);
      chars.push({ ch, cp, index: i });
      i += ch.length;
    }
    const out = [];
    const flagTags = /* @__PURE__ */ new Set();
    chars.forEach(({ cp }, n) => {
      var _a;
      if (cp !== 127988) {
        return;
      }
      let end = n + 1;
      while (chars[end] && chars[end].cp >= 917536 && chars[end].cp <= 917630) {
        end++;
      }
      if (end > n + 1 && ((_a = chars[end]) == null ? void 0 : _a.cp) === 917631) {
        for (let i = n + 1; i <= end; i++) {
          flagTags.add(i);
        }
      }
    });
    const neighbour = (n, step) => {
      var _a, _b;
      let i = n + step;
      while (chars[i] && (chars[i].cp === 65039 || chars[i].cp >= 127995 && chars[i].cp <= 127999)) {
        i += step;
      }
      return (_b = (_a = chars[i]) == null ? void 0 : _a.ch) != null ? _b : "";
    };
    chars.forEach(({ ch, cp, index }, n) => {
      var _a, _b, _c, _d;
      if (flagTags.has(n)) {
        return;
      }
      const joiner = cp === 8205 || cp === 8204;
      const prev = joiner && cp === 8205 && EMOJI.test(neighbour(n, -1)) ? neighbour(n, -1) : (_b = (_a = chars[n - 1]) == null ? void 0 : _a.ch) != null ? _b : "";
      const next = joiner && cp === 8205 && EMOJI.test(neighbour(n, 1)) ? neighbour(n, 1) : (_d = (_c = chars[n + 1]) == null ? void 0 : _c.ch) != null ? _d : "";
      if (isHidden(ch, cp, prev, next)) {
        out.push({ index, length: ch.length, kind: "hidden", codepoint: `U+${hex(cp)}`, name: hiddenName(cp) });
      }
    });
    for (let n = 0; n < chars.length; ) {
      if (!WORD_CHAR.test(chars[n].ch)) {
        n++;
        continue;
      }
      let end = n;
      while (end < chars.length && WORD_CHAR.test(chars[end].ch)) {
        end++;
      }
      const word = chars.slice(n, end);
      if (word.some((c) => LATIN.test(c.ch))) {
        for (const c of word) {
          const like = LOOK_ALIKE.get(c.ch);
          if (like) {
            const code = hex(c.cp);
            out.push({ index: c.index, length: c.ch.length, kind: "homoglyph", codepoint: `U+${code}`, name: FLAG_STRINGS.homoglyphName.replace("{0}", like.script).replace("{1}", c.ch).replace("{2}", code).replace("{3}", like.latin) });
          }
        }
      }
      n = end;
    }
    return out.sort((a, b) => a.index - b.index);
  }

  // ../core/src/marks.js
  var BLOCKS = "p,h1,h2,h3,h4,h5,h6,li,blockquote,td,th,div,pre,dt,dd,figcaption,caption,address";
  var INNER = /^(UL|OL|TABLE|BLOCKQUOTE|P|DIV|H[1-6])$/;
  var MIN_MARK_WORDS = 12;
  var STRONG_AI_SCORE = 0.85;
  var innerBlock = (el2) => Array.from(el2.children).find((child) => INNER.test(child.tagName));
  var RANK = { HUMAN: 1, UNSURE: 2, AI: 3 };
  var KIND = { AI: "ai", UNSURE: "unsure", HUMAN: "human" };
  var verdictOf = (win) => {
    var _a;
    const verdict = String((_a = win == null ? void 0 : win.verdict) != null ? _a : "").toUpperCase();
    return RANK[verdict] ? verdict : null;
  };
  var kindOf = (win) => {
    var _a;
    return (_a = KIND[verdictOf(win)]) != null ? _a : null;
  };
  function lineWindows(windows) {
    const out = /* @__PURE__ */ new Map();
    (windows || []).forEach((win, wi) => {
      const verdict = verdictOf(win);
      if (!verdict) {
        return;
      }
      for (const index of win.paragraphs || []) {
        const current = out.get(Number(index));
        if (current === void 0 || RANK[verdict] > RANK[verdictOf(windows[current])]) {
          out.set(Number(index), wi);
        }
      }
    });
    return out;
  }
  var words = (text) => text.split(" ").filter(Boolean).length;
  function marksFor(blocks, result) {
    if (!result || result.status !== "ok") {
      return [];
    }
    const owner = lineWindows(result.windows);
    const marks = [];
    blocks.forEach(({ el: el2, text }, index) => {
      const wi = owner.get(index);
      const kind = wi === void 0 ? null : kindOf(result.windows[wi]);
      if (kind && words(text) >= MIN_MARK_WORDS) {
        marks.push({ el: el2, kind, window: wi, index });
      }
    });
    return marks;
  }
  function isTinted(kind, score) {
    return kind === "human" || kind === "ai" && typeof score === "number" && score >= STRONG_AI_SCORE;
  }
  var percent = (fraction) => Math.round(Math.min(1, Math.max(0, Number(fraction) || 0)) * 100);
  function markCard(kind, win, t2) {
    const score = typeof (win == null ? void 0 : win.score) === "number" && Number.isFinite(win.score) ? Math.min(1, Math.max(0, win.score)) : null;
    const ai = score === null ? null : Math.round(score * 100);
    const fill = ai === null ? null : kind === "human" ? 100 - ai : ai;
    const n = Math.max(0, Math.round(Number(win == null ? void 0 : win.words) || 0));
    return {
      kind,
      label: t2(LABEL[kind]),
      words: n === 1 ? t2("1 word") : t2("{0} words", n.toLocaleString("en-US")),
      share: fill === null ? null : t2(kind === "human" ? "Human {0}%" : "AI {0}%", fill),
      fill
    };
  }
  function flagCard(flag, t2) {
    return {
      kind: flag.kind,
      label: t2(flag.kind === "hidden" ? FLAG_STRINGS.hiddenTitle : FLAG_STRINGS.homoglyphTitle),
      words: flag.codepoint,
      name: flag.name,
      hint: t2(flag.kind === "hidden" ? FLAG_STRINGS.hiddenHint : FLAG_STRINGS.homoglyphHint),
      share: null,
      fill: null
    };
  }
  var LABEL = { ai: "Likely AI", human: "Likely human", unsure: "Unsure" };

  // ../core/src/flags.js
  var EDITOR_INTERNALS = "[data-mce-bogus],[data-mce-caret],[data-slate-zero-width],[data-cke-filler],.ProseMirror-separator,.ProseMirror-trailingBreak,script,style";
  var CKEDITOR_FILLER = "\u2060".repeat(7);
  var MAX_DRAWN = 400;
  function scanFlags(root, { exclude = "" } = {}) {
    const skip = [EDITOR_INTERNALS, exclude].filter(Boolean).join(",");
    const found = [];
    const unit = (el2) => {
      let text = "";
      let segments = [];
      const flush = () => {
        for (const hit of findSuspicious(text)) {
          let at = segments.length - 1;
          while (at > 0 && segments[at].start > hit.index) {
            at--;
          }
          const segment = segments[at];
          const offset = segment ? hit.index - segment.start : -1;
          if (segment && offset >= 0 && offset < segment.node.data.length) {
            found.push({ kind: hit.kind, codepoint: hit.codepoint, cp: parseInt(hit.codepoint.slice(2), 16), name: hit.name, node: segment.node, offset, length: hit.length });
          }
        }
        text = "";
        segments = [];
      };
      const walk = (node) => {
        for (const child of node.childNodes) {
          if (child.nodeType === 3) {
            const filler = child.data.startsWith(CKEDITOR_FILLER);
            const placeholder = child.data === "\uFEFF" && node.textContent === "\uFEFF";
            segments.push({ node: child, start: text.length });
            text += placeholder ? " " : filler ? " ".repeat(CKEDITOR_FILLER.length) + child.data.slice(CKEDITOR_FILLER.length) : child.data;
          } else if (child.nodeType === 1) {
            if (child.matches(skip)) {
              continue;
            }
            if (child.tagName === "BR") {
              text += " ";
            } else if (child.matches(BLOCKS)) {
              flush();
              unit(child);
            } else {
              walk(child);
            }
          }
        }
      };
      walk(el2);
      flush();
    };
    unit(root);
    return found;
  }
  function countFlags(flags) {
    const count = { hidden: 0, homoglyph: 0 };
    for (const flag of flags) {
      count[flag.kind]++;
    }
    return count;
  }
  function createFlagScanner({ root, onChange, exclude = "", delay = 400 }) {
    let flags = [];
    let timer = 0;
    let observer = null;
    let observed = null;
    let destroyed = false;
    function watch(el2) {
      var _a, _b, _c;
      if (el2 === observed) {
        return;
      }
      observer == null ? void 0 : observer.disconnect();
      observer = null;
      observed = el2;
      const Observer = (_c = (_b = (_a = el2 == null ? void 0 : el2.ownerDocument) == null ? void 0 : _a.defaultView) == null ? void 0 : _b.MutationObserver) != null ? _c : globalThis.MutationObserver;
      if (el2 && Observer) {
        observer = new Observer(schedule);
        observer.observe(el2, { childList: true, characterData: true, subtree: true });
      }
    }
    function scan() {
      var _a;
      clearTimeout(timer);
      timer = 0;
      if (destroyed) {
        return flags;
      }
      const el2 = ((_a = root()) == null ? void 0 : _a.isConnected) ? root() : null;
      const next = el2 ? scanFlags(el2, { exclude }) : [];
      const changed = next.length > 0 || flags.length > 0;
      watch(el2);
      flags = next;
      if (changed) {
        onChange(flags);
      }
      return flags;
    }
    function schedule() {
      var _a;
      if (destroyed) {
        return;
      }
      watch(((_a = root()) == null ? void 0 : _a.isConnected) ? root() : null);
      clearTimeout(timer);
      timer = setTimeout(scan, delay);
    }
    return {
      schedule,
      scan,
      flags: () => flags,
      destroy() {
        destroyed = true;
        clearTimeout(timer);
        observer == null ? void 0 : observer.disconnect();
        observer = null;
        flags = [];
      }
    };
  }

  // ../core/src/layer.js
  var PALETTE = {
    light: {
      ai: { accent: "oklch(64.6% 0.222 41.116)", bar: "color-mix(in oklab, oklch(70.5% 0.213 47.604) 85%, #fff)", tint: "color-mix(in srgb, oklch(64.6% 0.222 41.116) 15%, transparent)" },
      unsure: { accent: "oklch(82.8% 0.189 84.429)", bar: "oklch(87.9% 0.169 91.605)", tint: "color-mix(in srgb, oklch(82.8% 0.189 84.429) 22%, transparent)" },
      human: { accent: "oklch(62.7% 0.194 149.214)", bar: "color-mix(in oklab, oklch(72.3% 0.219 149.579) 75%, #fff)", tint: "color-mix(in srgb, oklch(72.3% 0.219 149.579) 12%, transparent)" },
      flag: { accent: "oklch(57.7% 0.245 27.325)", tint: "color-mix(in srgb, oklch(57.7% 0.245 27.325) 14%, transparent)" }
    },
    dark: {
      ai: { accent: "oklch(75% 0.183 55.934)", bar: "color-mix(in oklab, oklch(75% 0.183 55.934) 85%, transparent)", tint: "color-mix(in srgb, oklch(75% 0.183 55.934) 17%, transparent)" },
      unsure: { accent: "oklch(82.8% 0.189 84.429)", bar: "color-mix(in oklab, oklch(87.9% 0.169 91.605) 80%, transparent)", tint: "color-mix(in srgb, oklch(82.8% 0.189 84.429) 16%, transparent)" },
      human: { accent: "oklch(79.2% 0.209 151.711)", bar: "color-mix(in oklab, oklch(79.2% 0.209 151.711) 80%, transparent)", tint: "color-mix(in srgb, oklch(79.2% 0.209 151.711) 13%, transparent)" },
      flag: { accent: "oklch(70.4% 0.191 22.216)", tint: "color-mix(in srgb, oklch(70.4% 0.191 22.216) 20%, transparent)" }
    }
  };
  function layerCss(dark) {
    const s = ".aid-marks";
    const p = dark ? PALETTE.dark : PALETTE.light;
    return `
${s} { position: absolute; top: 0; left: 0; width: 0; height: 0; pointer-events: none; }
${s} > * { position: absolute; display: block; margin: 0; padding: 0; }
${s} > b { z-index: 0; border-radius: 4px; }
${s} > i { z-index: 2; width: 4px; border-radius: 999px; }
${s} > u { z-index: 2; height: 1.5px; border-radius: 1px; text-decoration: none; }
${s} > s { z-index: 3; text-decoration: none; }
${s} > s[data-zero] { width: 2px; border-radius: 1px; background: ${p.flag.accent}; }
${s} > s[data-zero]::before { content: ''; position: absolute; top: -3px; left: -2px; width: 6px; height: 6px; border-radius: 50%; background: ${p.flag.accent}; }
${s} > s[data-box] { border-radius: 3px; background: ${p.flag.tint}; box-shadow: inset 0 0 0 1px ${p.flag.accent}; }
${s} > s[data-box][data-kind="homoglyph"] { box-shadow: inset 0 -2px 0 ${p.flag.accent}; }` + ["ai", "unsure", "human"].map((kind) => `
${s} > i[data-kind="${kind}"] { background: ${p[kind].bar}; }
${s} > b[data-kind="${kind}"] { background: ${p[kind].tint}; }
${s} > u[data-kind="${kind}"] { background: ${p[kind].accent}; }`).join("");
  }
  function mergeLineRects(rects) {
    const list = Array.from(rects).filter((r) => r.right - r.left >= 1 && r.bottom - r.top >= 1).map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })).sort((a, b) => a.top - b.top || a.left - b.left);
    const out = [];
    for (const r of list) {
      const line = out.find((l) => Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top) > Math.min(l.bottom - l.top, r.bottom - r.top) / 2);
      if (!line) {
        out.push(r);
        continue;
      }
      line.left = Math.min(line.left, r.left);
      line.right = Math.max(line.right, r.right);
      line.top = Math.min(line.top, r.top);
      line.bottom = Math.max(line.bottom, r.bottom);
    }
    return out;
  }
  var CARD_WIDTH = 224;
  var FLAG_CARD_WIDTH = 272;
  var CARD_HEIGHT = 96;
  var CARD_GAP = 8;
  var px = (n) => `${n.toFixed(1)}px`;
  var MarkPainter = class {
    /**
     * @param {object} o
     * @param {Element} o.root  the element holding the marked blocks; gets the pointer (an editor's body, the article)
     * @param {Element} o.layer  the absolutely positioned layer behind the root
     * @param {() => {dx: number, dy: number, barX: number}} o.place  client coordinates of the root's window to the layer's, and the bars' x
     * @param {() => {x: number, y: number}} [o.offset]  where the root's window sits in the page (an iframe's box)
     * @param {(card: object|null) => void} [o.onCard]  the hover card to show, in page coordinates, or null
     * @param {(text: string, ...args: any[]) => string} [o.t]  the editor's translate
     */
    constructor({ root, layer, place, offset, onCard, t: t2 }) {
      var _a;
      this.root = root;
      this.layer = layer;
      this.place = place;
      this.offset = offset || (() => ({ x: 0, y: 0 }));
      this.onCard = onCard || (() => {
      });
      this.t = t2 || ((text) => text);
      this.doc = root.ownerDocument;
      this.win = this.doc.defaultView;
      this.marks = [];
      this.windows = [];
      this.view = "highlight";
      this.markOf = /* @__PURE__ */ new Map();
      this.flags = [];
      this.flagBoxes = [];
      this.hoverFlag = null;
      this.revealed = -1;
      this.revealTimer = null;
      this.hoverWindow = -1;
      this.hoverEl = null;
      this.hoverTimer = null;
      this.cardOpen = false;
      this.pointer = { x: 0, y: 0 };
      this.frame = 0;
      this.fine = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
      this.schedule = this.schedule.bind(this);
      this.closeCard = this.closeCard.bind(this);
      this.endHover = this.endHover.bind(this);
      this.onMove = this.onMove.bind(this);
      this.area = root.tagName === "BODY" ? this.doc.documentElement : root;
      this.area.addEventListener("pointermove", this.onMove);
      this.area.addEventListener("pointerleave", this.endHover);
      this.area.addEventListener("pointerdown", this.closeCard);
      root.addEventListener("input", this.closeCard);
      this.listen(true);
      const Observer = this.win.ResizeObserver || window.ResizeObserver;
      this.resize = Observer ? new Observer(this.schedule) : null;
      (_a = this.resize) == null ? void 0 : _a.observe(root);
      root.addEventListener("scroll", this.schedule, { passive: true });
    }
    listen(on) {
      var _a, _b;
      const method = on ? "addEventListener" : "removeEventListener";
      const wins = this.win === window ? [window] : [this.win, window];
      for (const win of wins) {
        win[method]("keydown", this.closeCard, true);
        win[method]("scroll", this.closeCard, { capture: true, passive: true });
        win[method]("resize", this.schedule);
      }
      (_b = (_a = this.doc.fonts) == null ? void 0 : _a[method]) == null ? void 0 : _b.call(_a, "loadingdone", this.schedule);
    }
    /**
     * marks: [{ el, kind, window, index }] in document order; windows: the stored answer's windows; view: highlight | bars | off;
     * flags: the hidden characters and look-alike letters of scanFlags(), drawn in every view but off.
     */
    update({ marks, windows, view, flags }) {
      this.marks = marks || [];
      this.windows = windows || [];
      this.view = view || "highlight";
      this.flags = flags || [];
      this.markOf = new Map(this.marks.map((mark) => [mark.el, mark]));
      if (this.view === "off" || this.hoverEl && !this.markOf.has(this.hoverEl)) {
        this.endHover();
      }
      if (this.view === "off" || this.hoverFlag && !this.flags.includes(this.hoverFlag)) {
        this.hoverFlag = null;
        this.closeCard();
      }
      this.schedule();
    }
    schedule() {
      if (this.frame || !this.win) {
        return;
      }
      this.frame = this.win.requestAnimationFrame(() => {
        this.frame = 0;
        this.draw();
      });
    }
    /** A root that scrolls inside its own box cuts the marks off at that box, as it cuts its text. */
    clip(dx, dy) {
      const scrolls = this.root.tagName !== "BODY" && /auto|scroll/.test(this.win.getComputedStyle(this.root).overflowY);
      const r = this.root.getBoundingClientRect();
      const [l, t2, rt, b] = [r.left + dx, r.top + dy, r.right + dx, r.bottom + dy].map(px);
      this.layer.style.clipPath = scrolls ? `polygon(${l} ${t2}, ${rt} ${t2}, ${rt} ${b}, ${l} ${b})` : "";
    }
    ownLineBoxes(el2) {
      const range = this.doc.createRange();
      range.selectNodeContents(el2);
      const inner = innerBlock(el2);
      if (inner) {
        range.setEndBefore(inner);
      }
      return mergeLineRects(range.getClientRects());
    }
    /** The client rects of a flag's character, or none when the text moved on since the scan. */
    flagRects(flag) {
      const { node, offset, length } = flag;
      if (!node.isConnected || offset + length > node.data.length || node.data.codePointAt(offset) !== flag.cp) {
        return [];
      }
      const range = this.doc.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset + length);
      return Array.from(range.getClientRects()).filter((r) => r.bottom - r.top >= 1);
    }
    /** The shapes of the hidden characters and look-alikes; fills flagBoxes for the pointer and the card. */
    drawFlags(out, dx, dy) {
      const boxes = [];
      let drawn = 0;
      let last = null;
      for (const flag of this.flags) {
        if (drawn >= MAX_DRAWN) {
          break;
        }
        for (const r of this.flagRects(flag)) {
          const zero = r.right - r.left < 1;
          const box = { flag, left: r.left + dx, top: r.top + dy, right: r.right + dx, bottom: r.bottom + dy };
          boxes.push(box);
          if (zero && last && Math.abs(last.left - box.left) < 1 && Math.abs(last.top - box.top) < 1) {
            continue;
          }
          last = zero ? box : null;
          drawn++;
          out.push(zero ? `<s data-zero data-kind="${flag.kind}" style="left:${px(r.left + dx - 1)};top:${px(r.top + dy)};height:${px(Math.max(r.bottom - r.top, 8))}"></s>` : `<s data-box data-kind="${flag.kind}" style="left:${px(r.left + dx - 1)};top:${px(r.top + dy)};width:${px(r.right - r.left + 2)};height:${px(r.bottom - r.top)}"></s>`);
        }
      }
      this.flagBoxes = boxes;
    }
    draw() {
      var _a;
      const out = [];
      this.flagBoxes = [];
      if (this.view !== "off" && this.flags.length > 0 && this.root.isConnected) {
        const { dx, dy } = this.place();
        this.clip(dx, dy);
        this.drawFlags(out, dx, dy);
      }
      if (this.view !== "off" && this.marks.length > 0 && this.root.isConnected) {
        const { dx, dy, barX } = this.place();
        this.clip(dx, dy);
        const tints = this.view === "highlight";
        let group = null;
        const flush = () => {
          if (group && group.bottom - group.top > 6) {
            out.push(`<i data-kind="${group.kind}" style="left:${px(barX)};top:${px(group.top + 2)};height:${px(group.bottom - group.top - 4)}"></i>`);
          }
          group = null;
        };
        for (const { el: el2, kind, window: wi, index } of this.marks) {
          if (!el2.isConnected) {
            continue;
          }
          const box = el2.getBoundingClientRect();
          const inner = innerBlock(el2);
          const bottom = inner ? inner.getBoundingClientRect().top : box.bottom;
          if (bottom - box.top <= 0) {
            continue;
          }
          if (group && group.window === wi && group.index === index - 1) {
            group.bottom = bottom + dy;
            group.index = index;
          } else {
            flush();
            group = { kind, window: wi, index, top: box.top + dy, bottom: bottom + dy };
          }
          const tinted = tints && isTinted(kind, (_a = this.windows[wi]) == null ? void 0 : _a.score);
          const hovered = wi === this.hoverWindow;
          if (!tinted && !hovered) {
            continue;
          }
          for (const line of this.ownLineBoxes(el2)) {
            if (tinted) {
              out.push(`<b data-kind="${kind}" style="left:${px(line.left + dx - 3)};top:${px(line.top + dy - 1)};width:${px(line.right - line.left + 6)};height:${px(line.bottom - line.top + 2)}"></b>`);
            }
            if (hovered) {
              out.push(`<u data-kind="${kind}" style="left:${px(line.left + dx)};top:${px(line.bottom + dy + 1)};width:${px(line.right - line.left)}"></u>`);
            }
          }
        }
        flush();
      }
      this.layer.innerHTML = out.join("");
    }
    markAt(target) {
      for (let node = target; node && node !== this.root; node = node.parentNode) {
        const mark = this.markOf.get(node);
        if (mark) {
          return mark;
        }
      }
      return null;
    }
    /**
     * The mark at a height of the page, for a pointer that is not over a marked block: in the margin beside one, or in the gap
     * between two neighbouring blocks of one window (the gap belongs to the window, so its underline does not blink off and on
     * as the pointer moves from one paragraph to the next).
     */
    markAtY(y) {
      let previous = null;
      for (const mark of this.marks) {
        if (!mark.el.isConnected) {
          continue;
        }
        const box = mark.el.getBoundingClientRect();
        if (y >= box.top && y <= box.bottom) {
          return mark;
        }
        if (previous && y > previous.bottom && y < box.top) {
          return previous.mark.window === mark.window && previous.mark.index === mark.index - 1 ? previous.mark : null;
        }
        previous = { mark, bottom: box.bottom };
      }
      return null;
    }
    onMove(event) {
      var _a, _b;
      if (event.pointerType !== "mouse" || event.buttons !== 0 || this.view === "off" || this.fine && !this.fine.matches) {
        this.endHover();
        return;
      }
      this.pointer = { x: event.clientX, y: event.clientY };
      const hit = this.flagAt(event.clientX, event.clientY);
      if ((hit == null ? void 0 : hit.flag) !== this.hoverFlag) {
        this.hoverFlag = (_a = hit == null ? void 0 : hit.flag) != null ? _a : null;
        this.closeCard();
        if (hit) {
          this.hoverTimer = setTimeout(() => this.openFlagCard(hit), 250);
        }
      }
      if (hit) {
        return;
      }
      const mark = (_b = this.markAt(event.target)) != null ? _b : this.markAtY(event.clientY);
      if (!mark) {
        clearTimeout(this.hoverTimer);
        this.hoverTimer = null;
        return;
      }
      const next = mark.window;
      if (next !== this.hoverWindow) {
        this.hoverWindow = next;
        this.closeCard();
        this.schedule();
      }
      this.hoverEl = mark.el;
      if (this.cardOpen) {
        return;
      }
      clearTimeout(this.hoverTimer);
      this.hoverTimer = setTimeout(() => this.openCard(), 300);
    }
    closeCard() {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
      if (this.cardOpen) {
        this.cardOpen = false;
        this.onCard(null);
      }
    }
    endHover() {
      this.closeCard();
      this.hoverEl = null;
      this.hoverFlag = null;
      if (this.hoverWindow !== -1) {
        this.hoverWindow = -1;
        this.schedule();
      }
    }
    // The caret in page coordinates, if it is in the root: the card does not cover it.
    caretBox(off) {
      var _a, _b, _c;
      const selection = (_b = (_a = this.win).getSelection) == null ? void 0 : _b.call(_a);
      if (!selection || !selection.rangeCount || !this.root.contains(selection.anchorNode)) {
        return null;
      }
      const range = selection.getRangeAt(0);
      const box = (_c = range.getClientRects()[0]) != null ? _c : range.getBoundingClientRect();
      return box.width === 0 && box.height === 0 ? null : { top: box.top + off.y, bottom: box.bottom + off.y };
    }
    /** Where a card goes for a line (page coordinates): above it unless there is no room, out of the caret's way. */
    cardSpot(found, width = CARD_WIDTH) {
      const off = this.offset();
      const line = { top: found.top + off.y, bottom: found.bottom + off.y };
      const roomAbove = line.top - CARD_GAP - CARD_HEIGHT >= 8;
      const roomBelow = line.bottom + CARD_GAP + CARD_HEIGHT <= window.innerHeight - 8;
      let above = roomAbove || !roomBelow;
      const caret = this.caretBox(off);
      if (caret) {
        const coversAbove = caret.bottom > line.top - CARD_GAP - CARD_HEIGHT && caret.top < line.top;
        const coversBelow = caret.top < line.bottom + CARD_GAP + CARD_HEIGHT && caret.bottom > line.bottom;
        if (above && coversAbove && roomBelow) {
          above = false;
        } else if (!above && coversBelow && roomAbove) {
          above = true;
        }
      }
      const left = Math.min(Math.max(this.pointer.x + off.x - 28, 8), window.innerWidth - width - 8);
      return { left, top: above ? line.top - CARD_GAP : line.bottom + CARD_GAP, above };
    }
    /** The drawn box of a flag under a point of the root's window; a caret is narrow, so it is a few pixels wider to hit. */
    flagAt(x, y) {
      if (this.flagBoxes.length === 0) {
        return null;
      }
      const { dx, dy } = this.place();
      for (let i = this.flagBoxes.length - 1; i >= 0; i--) {
        const b = this.flagBoxes[i];
        if (x + dx >= b.left - 4 && x + dx <= b.right + 4 && y + dy >= b.top - 1 && y + dy <= b.bottom + 1) {
          return b;
        }
      }
      return null;
    }
    /** A flag's box in the root window's client coordinates now. */
    clientBox(box) {
      const { dx, dy } = this.place();
      return { left: box.left - dx, top: box.top - dy, right: box.right - dx, bottom: box.bottom - dy };
    }
    openFlagCard(box) {
      this.hoverTimer = null;
      if (!box.flag.node.isConnected || this.view === "off") {
        return;
      }
      this.cardOpen = true;
      this.onCard({ ...flagCard(box.flag, this.t), ...this.cardSpot(this.clientBox(box), FLAG_CARD_WIDTH) });
    }
    /** Brings the next hidden character or look-alike letter into view and shows its card (the first one the first time). */
    reveal() {
      var _a, _b;
      const live = this.flags.filter((flag2) => flag2.node.isConnected);
      if (live.length === 0) {
        return;
      }
      this.revealed = (this.revealed + 1) % live.length;
      const flag = live[this.revealed];
      (_b = (_a = flag.node.parentElement) == null ? void 0 : _a.scrollIntoView) == null ? void 0 : _b.call(_a, { block: "center", inline: "nearest" });
      clearTimeout(this.revealTimer);
      this.revealTimer = setTimeout(() => {
        this.schedule();
        this.win.requestAnimationFrame(() => {
          const box = this.flagBoxes.find((b) => b.flag === flag);
          if (box) {
            const c = this.clientBox(box);
            this.pointer = { x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 };
            this.hoverFlag = flag;
            this.openFlagCard(box);
          }
        });
      }, 160);
    }
    openCard() {
      var _a;
      this.hoverTimer = null;
      const mark = this.hoverEl ? this.markOf.get(this.hoverEl) : null;
      const win = mark ? this.windows[mark.window] : null;
      if (!mark || !win || !mark.el.isConnected) {
        return;
      }
      const lines = this.ownLineBoxes(mark.el);
      const found = (_a = lines.find((l) => this.pointer.y >= l.top - 4 && this.pointer.y <= l.bottom + 4)) != null ? _a : lines[0];
      if (!found) {
        return;
      }
      this.cardOpen = true;
      this.onCard({ ...markCard(mark.kind, win, this.t), ...this.cardSpot(found) });
    }
    destroy() {
      var _a, _b;
      clearTimeout(this.revealTimer);
      this.closeCard();
      this.area.removeEventListener("pointermove", this.onMove);
      this.area.removeEventListener("pointerleave", this.endHover);
      this.area.removeEventListener("pointerdown", this.closeCard);
      this.root.removeEventListener("input", this.closeCard);
      this.root.removeEventListener("scroll", this.schedule);
      this.listen(false);
      (_a = this.resize) == null ? void 0 : _a.disconnect();
      if (this.frame) {
        (_b = this.win) == null ? void 0 : _b.cancelAnimationFrame(this.frame);
        this.frame = 0;
      }
      this.layer.innerHTML = "";
    }
  };

  // ../core/src/text.js
  var format = (text, ...args) => String(text).replace(/\{(\d+)\}/g, (match, i) => i in args ? args[i] : match);
  var joinBlocks = (blocks) => blocks.map((block) => block.text).join("\n");
  var opaque = (color) => Boolean(color) && color !== "transparent" && !/rgba\(.*,\s*0\)$/.test(color);

  // ../core/src/controller.js
  var DEFAULT_OPTIONS = {
    /** Where the text is posted as { text }. Your server route adds the API key (recommended). */
    endpoint: DEFAULT_ENDPOINT,
    /** Sent as X-Api-Token. Only for internal tools: the key is visible in the page. */
    apiKey: "",
    /** async ({ text }) => answer: your own transport. Return the data object of the API answer. */
    request: null,
    /** Show the bar under the editor. false for your own controls (see the state). */
    bar: true,
    /** (result) => void, after each answer. */
    onResult: null,
    /** (state) => void, after every change of the state, view or notice. */
    onChange: null,
    /** ({ message, type, link }) => void, to show messages yourself. By default they appear under the bar. */
    onNotice: null
  };
  var NOTICE_CSS = `
.aid-notice { box-sizing: border-box; padding: 6px 8px; font: 13px/1.4 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; color: #111827; }
.aid-notice.is-dark { color: #eceef1; }
.aid-notice--error { color: oklch(55.3% 0.195 38.402); }
.aid-notice.is-dark.aid-notice--error { color: oklch(75% 0.183 55.934); }
.aid-notice a { color: inherit; text-decoration: underline; }
`;
  var t = format;
  function createController(env, deps = {}) {
    var _a;
    const { Painter = MarkPainter, makeCard = createCard, makeBar = createBar } = deps;
    const options = { ...DEFAULT_OPTIONS, ...env.options };
    const links = errorLinks(env.source);
    const state = {
      status: "idle",
      result: null,
      /** ai | unsure | human of the current answer, else null. */
      kind: null,
      /** The share of AI text of the current answer, 0 to 100. */
      percent: 0,
      /** highlight | bars | off */
      view: "highlight",
      checkedAt: null,
      /** The last message { message, type, link }, null when there is none. */
      notice: null,
      /** How many hidden characters and look-alike letters the text has now: { hidden, homoglyph }. */
      flags: { hidden: 0, homoglyph: 0 }
    };
    let flags = [];
    let busy = false;
    let shown = "highlight";
    let stale = false;
    let answered = "";
    let marks = [];
    let painter = null;
    let card = null;
    let bar = null;
    let noticeEl = null;
    let noticeTimer = 0;
    let dark = false;
    let restore = null;
    let mountedRoot = null;
    let destroyed = false;
    const root = () => {
      const el2 = env.root();
      return (el2 == null ? void 0 : el2.isConnected) ? el2 : null;
    };
    async function send(text) {
      if (options.request) {
        return options.request({ text });
      }
      return requestCheck({ text, endpoint: options.endpoint, apiKey: options.apiKey, unreachable: t("Could not reach the AI detector.") });
    }
    const changed = () => {
      var _a2;
      return (_a2 = options.onChange) == null ? void 0 : _a2.call(options, state);
    };
    function renderNotice() {
      var _a2;
      if (!bar || options.onNotice) {
        return;
      }
      const n = state.notice;
      if (!n) {
        noticeEl == null ? void 0 : noticeEl.remove();
        noticeEl = null;
        return;
      }
      if (!noticeEl) {
        noticeEl = bar.el.ownerDocument.createElement("div");
        bar.el.after(noticeEl);
      }
      noticeEl.className = `aid-notice aid-notice--${n.type}${isDark((_a2 = root()) != null ? _a2 : bar.el) ? " is-dark" : ""}`;
      noticeEl.setAttribute("role", n.type === "error" ? "alert" : "status");
      noticeEl.textContent = n.message;
      if (n.link) {
        const a = noticeEl.ownerDocument.createElement("a");
        a.href = n.link.href;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = n.link.text;
        noticeEl.append(" ", a);
      }
    }
    function dismiss() {
      clearTimeout(noticeTimer);
      if (state.notice) {
        state.notice = null;
        renderNotice();
        changed();
      }
    }
    function notify(message, type = "info", link = null) {
      var _a2;
      clearTimeout(noticeTimer);
      state.notice = { message, type, link: link ? { text: t(link.text), href: link.href } : null };
      (_a2 = options.onNotice) == null ? void 0 : _a2.call(options, state.notice);
      renderNotice();
      changed();
      if (!link) {
        noticeTimer = setTimeout(dismiss, 8e3);
      }
    }
    function mount() {
      const el2 = root();
      const parent = el2 == null ? void 0 : el2.parentElement;
      if (painter || !el2 || !parent) {
        return;
      }
      const doc = el2.ownerDocument;
      const background = getComputedStyle(el2).backgroundColor;
      const style = doc.createElement("style");
      const previous = { parent: parent.style.cssText, el: el2.style.cssText };
      dark = isDark(el2);
      style.textContent = layerCss(dark);
      doc.head.appendChild(style);
      if (getComputedStyle(parent).position === "static") {
        parent.style.position = "relative";
      }
      el2.style.position = "relative";
      el2.style.zIndex = "1";
      if (opaque(background)) {
        parent.style.background = background;
        el2.style.background = "transparent";
      }
      const layer = doc.createElement("div");
      layer.className = "aid-marks";
      layer.setAttribute("aria-hidden", "true");
      el2.before(layer);
      card = makeCard(() => dark);
      painter = new Painter({
        root: el2,
        layer,
        t,
        onCard: card.show,
        place: () => {
          const p = parent.getBoundingClientRect();
          const x = p.left + parent.clientLeft - parent.scrollLeft;
          const y = p.top + parent.clientTop - parent.scrollTop;
          const text = marks.reduce((left, mark) => Math.min(left, mark.el.getBoundingClientRect().left), Infinity);
          const edge = el2.getBoundingClientRect().left;
          return { dx: -x, dy: -y, barX: Math.max(edge + 2, (Number.isFinite(text) ? text : edge) - 10) - x };
        }
      });
      mountedRoot = el2;
      restore = () => {
        painter == null ? void 0 : painter.destroy();
        card == null ? void 0 : card.remove();
        layer.remove();
        style.remove();
        parent.style.cssText = previous.parent;
        el2.style.cssText = previous.el;
        painter = card = restore = mountedRoot = null;
      };
    }
    function renderBar() {
      const el2 = root();
      bar == null ? void 0 : bar.render({
        status: state.status,
        kind: state.kind,
        percent: state.percent,
        view: state.view,
        checkedAt: state.checkedAt,
        dark: el2 ? isDark(el2) : false,
        flags: state.flags
      });
    }
    function paint() {
      var _a2;
      const result = state.result;
      state.status = busy ? "busy" : result ? "ok" : stale ? "stale" : "idle";
      state.kind = result ? (_a2 = kindOf(result)) != null ? _a2 : "unsure" : null;
      state.percent = result ? percent(result.ai_fraction) : 0;
      if (painter && root() !== mountedRoot) {
        restore();
      }
      if ((result || flags.length > 0) && !painter) {
        mount();
      }
      state.flags = countFlags(flags);
      painter == null ? void 0 : painter.update({ marks, windows: result == null ? void 0 : result.windows, view: state.view, flags });
      renderBar();
      changed();
    }
    const markBlocks = (blocks) => marksFor(blocks, state.result).filter((mark) => mark.el);
    function setView(next) {
      if (!VIEWS.includes(next)) {
        return;
      }
      state.view = next;
      shown = next === "off" ? shown : next;
      paint();
    }
    function clear() {
      stale = false;
      state.result = null;
      state.checkedAt = null;
      marks = [];
      paint();
    }
    async function check() {
      var _a2;
      if (busy || destroyed || !root()) {
        return;
      }
      const blocks = env.blocks();
      if (blocks.length === 0) {
        notify(t("Add some text to check."));
        return;
      }
      const sent = joinBlocks(blocks);
      busy = true;
      dismiss();
      paint();
      try {
        const result = await send(sent);
        const current = destroyed ? null : env.blocks();
        if (!current || joinBlocks(current) !== sent) {
          return;
        }
        if ((result == null ? void 0 : result.status) === "too_short") {
          notify(t("The text is too short to check. Add a few more sentences."));
        } else if ((result == null ? void 0 : result.status) === "unsupported_language") {
          notify(t("Only English text can be checked for now."));
        } else if ((result == null ? void 0 : result.status) === "ok") {
          state.view = state.view === "off" ? shown : state.view;
          stale = false;
          answered = sent;
          state.result = result;
          state.checkedAt = /* @__PURE__ */ new Date();
          marks = markBlocks(current);
        } else {
          throw new DetectorError(0);
        }
        (_a2 = options.onResult) == null ? void 0 : _a2.call(options, result);
      } catch (e) {
        if (!destroyed) {
          const known = ERRORS[e == null ? void 0 : e.status];
          notify(known ? t(known) : (e == null ? void 0 : e.message) || t("The AI check failed. Try again later."), "error", links[e == null ? void 0 : e.status]);
        }
      } finally {
        busy = false;
        if (!destroyed) {
          paint();
        }
      }
    }
    function refresh() {
      scanner.schedule();
      if (destroyed || !state.result) {
        return;
      }
      const current = env.blocks();
      if (joinBlocks(current) === answered) {
        marks = markBlocks(current);
      } else {
        state.result = null;
        state.checkedAt = null;
        marks = [];
        stale = true;
      }
      paint();
    }
    const scanner = createFlagScanner({
      root,
      exclude: env.exclude,
      onChange: (found) => {
        flags = found;
        paint();
      }
    });
    function revealFlag() {
      var _a2;
      if (state.view === "off") {
        setView(shown);
      }
      (_a2 = painter == null ? void 0 : painter.reveal) == null ? void 0 : _a2.call(painter);
    }
    scanner.schedule();
    if (options.bar && env.placeBar) {
      const el2 = root();
      const doc = (_a = el2 == null ? void 0 : el2.ownerDocument) != null ? _a : document;
      if (!doc.getElementById("aid-notice-style")) {
        const style = doc.createElement("style");
        style.id = "aid-notice-style";
        style.textContent = NOTICE_CSS;
        doc.head.appendChild(style);
      }
      bar = makeBar({ doc, t, onRun: check, onView: setView, onFlags: revealFlag });
      env.placeBar(bar.el);
      renderBar();
    }
    return {
      state,
      check,
      clear,
      setView,
      refresh,
      revealFlag,
      /** Looks for hidden characters now instead of after the pause. */
      scan: scanner.scan,
      /** Removes the marks, the bar and every listener. */
      destroy() {
        destroyed = true;
        clearTimeout(noticeTimer);
        scanner.destroy();
        restore == null ? void 0 : restore();
        bar == null ? void 0 : bar.remove();
        noticeEl == null ? void 0 : noticeEl.remove();
      }
    };
  }

  // src/index.js
  var LIST_ITEM = /^[*#:;]+\s*/;
  var inline = (line) => line.replace(/\[\[(?:file|image|category|media):[^\]]*\]\]/gi, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[(?:https?:)?\/\/\S+\s+([^\]]*)\]/g, "$1").replace(/\[(?:https?:)?\/\/\S+\]/g, "").replace(/'{2,5}/g, "").replace(/<[^>]+>/g, "").replace(/__[A-Z]+__/g, "").replace(/\s+/g, " ").trim();
  function wikitextBlocks(source) {
    let text = String(source).replace(/<!--[\s\S]*?-->/g, "").replace(/<(nowiki|pre|syntaxhighlight|source|code|math|ref|gallery|score|timeline|references|noinclude)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "").replace(/<ref\b[^>]*\/>/gi, "").replace(/^\s*\{\|[\s\S]*?^\s*\|\}.*$/gm, "");
    for (let prev = ""; prev !== text; ) {
      prev = text;
      text = text.replace(/\{\{[^{}]*\}\}/g, "");
    }
    const lines = [];
    let paragraph = [];
    const flush = () => {
      const line = inline(paragraph.join(" "));
      if (line) {
        lines.push(line);
      }
      paragraph = [];
    };
    for (const raw of text.split(/\r?\n/)) {
      const heading = raw.match(/^\s*={1,6}\s*(.*?)\s*={1,6}\s*$/);
      if (raw.trim() === "" || /^-{4,}\s*$/.test(raw) || /^ /.test(raw)) {
        flush();
      } else if (heading) {
        flush();
        paragraph.push(heading[1]);
        flush();
      } else if (LIST_ITEM.test(raw)) {
        flush();
        paragraph.push(raw.replace(LIST_ITEM, ""));
        flush();
      } else {
        paragraph.push(raw);
      }
    }
    flush();
    return lines;
  }
  function makeRequest({ api, title }) {
    return async ({ text }) => {
      var _a, _b, _c, _d, _e, _f;
      let res;
      try {
        res = await api.postWithToken("csrf", { action: "aidetector", title, text, format: "json", formatversion: 2 });
      } catch (e) {
        throw new DetectorError(0, "Could not reach the AI detector.");
      }
      const body = JSON.parse((_b = (_a = res == null ? void 0 : res.aidetector) == null ? void 0 : _a.body) != null ? _b : "null");
      if (((_c = res == null ? void 0 : res.aidetector) == null ? void 0 : _c.status) !== 200 || !(body == null ? void 0 : body.success)) {
        throw new DetectorError((_e = (_d = res == null ? void 0 : res.aidetector) == null ? void 0 : _d.status) != null ? _e : 0, (_f = body == null ? void 0 : body.error) == null ? void 0 : _f.message);
      }
      return body.data;
    };
  }
  function init(doc, { api, title, getText } = {}) {
    var _a;
    const textarea = doc.getElementById("wpTextbox1");
    if (!textarea || doc.querySelector(".aid-panel")) {
      return null;
    }
    const text = getText != null ? getText : () => textarea.value;
    const panel = doc.createElement("div");
    const root = doc.createElement("div");
    let active = false;
    panel.className = "aid-panel";
    panel.style.cssText = "margin:8px 0";
    root.className = "aid-text";
    root.hidden = true;
    root.style.cssText = "padding:8px 12px;border:1px solid #c8ccd1;border-radius:2px;max-height:360px;overflow:auto;background:#fff;color:#202122";
    panel.append(root);
    const blocks = () => {
      const lines = wikitextBlocks(text());
      if (lines.join("\n") !== Array.from(root.children, (p) => p.textContent).join("\n")) {
        root.replaceChildren(
          ...lines.map((line) => {
            const p = doc.createElement("p");
            p.textContent = line;
            p.style.margin = "0 0 6px";
            return p;
          })
        );
      }
      return Array.from(root.children, (el2) => ({ el: el2, text: el2.textContent }));
    };
    const detector = createController({
      source: "mediawiki-ai-detector",
      options: { request: makeRequest({ api, title }) },
      root: () => root,
      blocks: () => {
        active = true;
        root.hidden = false;
        return blocks();
      },
      placeBar: (bar) => panel.prepend(bar)
    });
    let timer = 0;
    textarea.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => active && detector.refresh(), 300);
    });
    ((_a = textarea.closest(".wikiEditor-ui")) != null ? _a : textarea).before(panel);
    return detector;
  }
  if (typeof document !== "undefined" && globalThis.mw && globalThis.$) {
    globalThis.$(
      () => init(document, {
        api: new globalThis.mw.Api(),
        title: globalThis.mw.config.get("wgPageName"),
        // jquery.textSelection reads the same text whichever editor (plain, WikiEditor, CodeMirror) is on the textarea.
        getText: () => globalThis.$("#wpTextbox1").textSelection("getContents")
      })
    );
  }
})();
