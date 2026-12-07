/**
 * The AI detector in the MediaWiki source editor. A "Check for AI writing" bar above the edit box: the editor's wikitext goes to
 * action=aidetector (which adds the API key on the server) and the answer is drawn on a read-only copy of the text.
 * The edit box is never touched, so the marks cannot enter the page, its revisions or the editor's undo history.
 */

import { DetectorError } from '@assetfeed/ai-detector-core/api.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'

const LIST_ITEM = /^[*#:;]+\s*/

const inline = (line) =>
    line
        .replace(/\[\[(?:file|image|category|media):[^\]]*\]\]/gi, '')
        .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
        .replace(/\[(?:https?:)?\/\/\S+\s+([^\]]*)\]/g, '$1')
        .replace(/\[(?:https?:)?\/\/\S+\]/g, '')
        .replace(/'{2,5}/g, '')
        .replace(/<[^>]+>/g, '')
        .replace(/__[A-Z]+__/g, '')
        .replace(/\s+/g, ' ')
        .trim()

/**
 * The prose lines of wikitext: one per paragraph, heading or list item. Comments, templates, tables, references, code and
 * preformatted lines are left out.
 * shortcut: a light reader, not a wikitext parser (no nested tables, nested file captions or parser functions); upgrade if checks on such pages read badly.
 */
export function wikitextBlocks(source) {
    let text = String(source)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(nowiki|pre|syntaxhighlight|source|code|math|ref|gallery|score|timeline|references|noinclude)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
        .replace(/<ref\b[^>]*\/>/gi, '')
        .replace(/^\s*\{\|[\s\S]*?^\s*\|\}.*$/gm, '')

    for (let prev = ''; prev !== text; ) {
        prev = text
        text = text.replace(/\{\{[^{}]*\}\}/g, '')
    }

    const lines = []
    let paragraph = []
    const flush = () => {
        const line = inline(paragraph.join(' '))

        if (line) {
            lines.push(line)
        }

        paragraph = []
    }

    for (const raw of text.split(/\r?\n/)) {
        const heading = raw.match(/^\s*={1,6}\s*(.*?)\s*={1,6}\s*$/)

        if (raw.trim() === '' || /^-{4,}\s*$/.test(raw) || /^ /.test(raw)) {
            flush()
        } else if (heading) {
            flush()
            paragraph.push(heading[1])
            flush()
        } else if (LIST_ITEM.test(raw)) {
            flush()
            paragraph.push(raw.replace(LIST_ITEM, ''))
            flush()
        } else {
            paragraph.push(raw)
        }
    }

    flush()

    return lines
}

/** The check as a POST to action=aidetector with a csrf token. Resolves with the API's data object. */
export function makeRequest({ api, title }) {
    return async ({ text }) => {
        let res

        try {
            res = await api.postWithToken('csrf', { action: 'aidetector', title, text, format: 'json', formatversion: 2 })
        } catch {
            throw new DetectorError(0, 'Could not reach the AI detector.')
        }

        const body = JSON.parse(res?.aidetector?.body ?? 'null')

        if (res?.aidetector?.status !== 200 || !body?.success) {
            throw new DetectorError(res?.aidetector?.status ?? 0, body?.error?.message)
        }

        return body.data
    }
}

export function init(doc, { api, title, getText } = {}) {
    const textarea = doc.getElementById('wpTextbox1')

    if (!textarea || doc.querySelector('.aid-panel')) {
        return null
    }

    const text = getText ?? (() => textarea.value)
    const panel = doc.createElement('div')
    const root = doc.createElement('div')
    let active = false

    panel.className = 'aid-panel'
    panel.style.cssText = 'margin:8px 0'
    // A read-only copy of the text: the marks are drawn on it. It stays hidden until the first check.
    root.className = 'aid-text'
    root.hidden = true
    root.style.cssText = 'padding:8px 12px;border:1px solid #c8ccd1;border-radius:2px;max-height:360px;overflow:auto;background:#fff;color:#202122'
    panel.append(root)

    const blocks = () => {
        const lines = wikitextBlocks(text())

        // Rebuilt only when the text changed, so the layer and the marks on an unchanged copy stay.
        if (lines.join('\n') !== Array.from(root.children, (p) => p.textContent).join('\n')) {
            root.replaceChildren(
                ...lines.map((line) => {
                    const p = doc.createElement('p')

                    p.textContent = line
                    p.style.margin = '0 0 6px'

                    return p
                }),
            )
        }

        return Array.from(root.children, (el) => ({ el, text: el.textContent }))
    }

    const detector = createController({
        source: 'mediawiki-ai-detector',
        options: { request: makeRequest({ api, title }) },
        root: () => root,
        blocks: () => {
            active = true
            root.hidden = false

            return blocks()
        },
        placeBar: (bar) => panel.prepend(bar),
    })

    let timer = 0
    textarea.addEventListener('input', () => {
        clearTimeout(timer)
        timer = setTimeout(() => active && detector.refresh(), 300)
    })
    // Before the textarea (or the WikiEditor frame around it), so the page's own markup is not changed.
    ;(textarea.closest('.wikiEditor-ui') ?? textarea).before(panel)

    return detector
}

if (typeof document !== 'undefined' && globalThis.mw && globalThis.$) {
    globalThis.$(() =>
        init(document, {
            api: new globalThis.mw.Api(),
            title: globalThis.mw.config.get('wgPageName'),
            // jquery.textSelection reads the same text whichever editor (plain, WikiEditor, CodeMirror) is on the textarea.
            getText: () => globalThis.$('#wpTextbox1').textSelection('getContents'),
        }),
    )
}
