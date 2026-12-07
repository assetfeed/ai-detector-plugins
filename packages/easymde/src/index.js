/**
 * AI writing check for EasyMDE (2.x, CodeMirror 5), by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * button() is a toolbar item, attach(easymde, options) puts the bar under the editor. A check sends the Markdown text, one line
 * per paragraph, to the AssetFeed AI detector and marks the answer beside the text: a side bar per passage (orange: likely AI,
 * amber: unsure, green: likely human), a tint behind strong passages and a card on hover. The marks are drawn in a layer beside
 * the editor, not in the document, so nothing reaches easymde.value(), the saved text or the undo history.
 *
 *   const easymde = new EasyMDE({ element, toolbar: ['bold', 'italic', button()] })
 *   attach(easymde, { endpoint: '/my-proxy/ai-check' })
 *   easymde.aiDetector.check()
 */

import { DEFAULT_ENDPOINT, createController } from '@assetfeed/ai-detector-core/controller.js'

export { DEFAULT_ENDPOINT }

const FENCE = /^ {0,3}(```+|~~~+)/
const HEADING = /^ {0,3}#{1,6}(?:\s+|$)/
const ITEM = /^\s*(?:[-*+]|\d{1,9}[.)])\s+/
const QUOTE = /^\s*(?:>\s?)+/
const RULE = /^ {0,3}(?:([-*_])(?:\s*\1){2,}|=+)\s*$/

/**
 * The Markdown paragraphs of the text: [{ first, last, text }] with line numbers from 0. Blank lines, rules and fenced code end a
 * paragraph (the code itself is not sent); a heading and each list item are lines of their own. The line's markers (#, -, 1., >)
 * are dropped, inline Markdown is kept as typed.
 * shortcut: indented code blocks and tables are not told apart from paragraphs, add it if the detector sees noise from them.
 */
export function paragraphs(lines) {
    const out = []
    let fence = null
    let cur = null

    const flush = () => {
        const text = cur?.parts.join(' ').replace(/\s+/g, ' ').trim()

        if (text) {
            out.push({ first: cur.first, last: cur.last, text })
        }

        cur = null
    }

    lines.forEach((raw, i) => {
        const f = FENCE.exec(raw)

        if (fence) {
            fence = f && f[1][0] === fence[0] && f[1].length >= fence.length ? null : fence
            return
        }

        if (f) {
            flush()
            fence = f[1]
            return
        }

        if (raw.trim() === '' || RULE.test(raw)) {
            flush()
            return
        }

        const unquoted = raw.replace(QUOTE, '')
        const heading = HEADING.test(unquoted)

        if (heading || ITEM.test(unquoted)) {
            flush()
        }

        cur ??= { first: i, last: i, parts: [] }
        cur.last = i
        cur.parts.push(unquoted.replace(HEADING, '').replace(ITEM, ''))

        if (heading) {
            flush()
        }
    })
    flush()

    return out
}

/** The paragraphs now, each with the first of its lines CodeMirror has rendered (null when none is: scrolled out of view). */
function collect(cm) {
    const rendered = new Map()

    // display.view is CodeMirror's list of the line elements it keeps; there is no public call for it.
    for (const view of cm.display.view ?? []) {
        const n = view.line && !view.hidden ? cm.getLineNumber(view.line) : null

        if (n !== null && view.text?.isConnected) {
            rendered.set(n, view.text)
        }
    }

    const lines = Array.from({ length: cm.lineCount() }, (_, i) => cm.getLine(i))

    return paragraphs(lines).map(({ first, last, text }) => {
        let el = null

        for (let n = first; n <= last && !el; n++) {
            el = rendered.get(n) ?? null
        }

        return { el, text }
    })
}

/**
 * Adds the detector to an EasyMDE instance (once): easymde.aiDetector.{check, clear, setView, state, destroy}.
 * @param {object} easymde  the EasyMDE instance
 * @param {object} [options]  endpoint, apiKey, request, bar, onResult, onChange, onNotice
 * @param {object} [deps]  replaceable parts of the shared controller, for tests
 */
export function attach(easymde, options = {}, deps = {}) {
    if (easymde.aiDetector) {
        return easymde.aiDetector
    }

    const cm = easymde.codemirror
    const wrapper = cm.getWrapperElement()
    const detector = createController({
        source: 'easymde-ai-detector',
        options,
        root: () => wrapper,
        // CodeMirror fills an empty line with a zero width space in span[cm-text]; it is not the author's.
        exclude: '[cm-text]',
        blocks: () => collect(cm),
        placeBar: (bar) => (easymde.gui?.statusbar ?? wrapper).after(bar),
    }, deps)

    // CodeMirror re-renders and drops lines on edit and scroll: the marks follow the line elements that exist now.
    let timer = 0
    const redraw = () => {
        timer ||= setTimeout(() => {
            timer = 0
            detector.refresh()
        }, 16)
    }
    const redrawEvents = ['update', 'refresh', 'scroll', 'viewportChange']
    const toTextArea = easymde.toTextArea

    // An answer is for the text it was given: the first edit after it drops the marks.
    cm.on('change', detector.refresh)
    redrawEvents.forEach((name) => cm.on(name, redraw))

    const api = {
        check: detector.check,
        clear: detector.clear,
        setView: detector.setView,
        get state() {
            return detector.state
        },
        destroy() {
            clearTimeout(timer)
            cm.off('change', detector.refresh)
            redrawEvents.forEach((name) => cm.off(name, redraw))
            detector.destroy()
            easymde.toTextArea = toTextArea
            delete easymde.aiDetector
        },
    }

    easymde.toTextArea = function () {
        api.destroy()

        return toTextArea.apply(this, arguments)
    }
    easymde.aiDetector = api

    return api
}

/**
 * The toolbar item: put it in EasyMDE's `toolbar` option. Pressing it runs a check; the detector is attached on the first press if
 * attach() was not called, but then the bar appears only then.
 */
export function button(options = {}) {
    return {
        name: 'ai-detector',
        text: 'AI',
        title: 'Check for AI writing',
        className: 'ai-detector',
        noDisable: true,
        action: (easymde) => attach(easymde, options).check(),
    }
}
