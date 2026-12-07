/**
 * The AI detector in the DokuWiki editor. A "Check for AI writing" button in the edit toolbar and a bar under the wiki-syntax
 * textarea: the textarea's text goes to the wiki's own AJAX call (which adds the API key on the server) and the answer is drawn
 * on a read-only copy of the text under the editor. The textarea itself is never touched, so the marks cannot enter the page
 * source, its revisions or the editor's undo history.
 */

import { DetectorError } from '@assetfeed/ai-detector-core/api.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'

const LIST_ITEM = /^( {2,}|\t+)[*-]\s+/
const WRAPPED = /<(code|file|html|php|nowiki)\b[^>]*>[\s\S]*?<\/\1>|%%[\s\S]*?%%/gi

const inline = (line) =>
    line
        .replace(/\{\{[^}]*\}\}/g, '')
        .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
        .replace(/\[\[([^\]]*)\]\]/g, '$1')
        .replace(/<\/?[a-z][^>]*>/gi, '')
        .replace(/~~[A-Z_:]+~~/g, '')
        .replace(/\\\\(\s|$)/g, ' ')
        .replace(/\*\*|__|''/g, '')
        // Italics are //text//, but the // in an address (http://) is not a mark.
        .replace(/(^|[^:])\/\//g, '$1')
        .replace(/\s+/g, ' ')
        .trim()

/**
 * The prose lines of DokuWiki syntax: one per paragraph, heading, list item, quote line or table cell. Code, file, html and
 * nowiki blocks, indented code and macros are left out.
 * shortcut: a light line reader, not the wiki's parser (no plugin syntax, footnotes are read as text); upgrade if checks on such pages read badly.
 */
export function wikiBlocks(source) {
    const lines = []
    let paragraph = []

    const flush = () => {
        const text = inline(paragraph.join(' '))

        if (text) {
            lines.push(text)
        }

        paragraph = []
    }

    for (const raw of String(source).replace(WRAPPED, '\n\n').split(/\r?\n/)) {
        const line = raw.replace(/^(\s*>)+\s?/, '')

        if (line.trim() === '' || /^\s*-{4,}\s*$/.test(line)) {
            flush()
        } else if (/^\s*={2,6}[^=].*$/.test(line)) {
            flush()
            paragraph.push(line.replace(/^\s*=+\s*/, '').replace(/\s*=+\s*$/, ''))
            flush()
        } else if (/^[\^|]/.test(line.trim())) {
            flush()
            line.trim().split(/[\^|]/).forEach((cell) => {
                paragraph.push(cell)
                flush()
            })
        } else if (LIST_ITEM.test(line)) {
            flush()
            paragraph.push(line.replace(LIST_ITEM, ''))
        } else if (/^( {2}|\t)/.test(line)) {
            flush() // indented code
        } else {
            paragraph.push(line)
        }
    }

    flush()

    return lines
}

/** The wiki-syntax field and the form around it. Absent on other pages, and on a page the user may only read. */
export function findEditor(doc) {
    const textarea = doc.getElementById('wiki__text')
    const form = textarea?.closest('form')

    return textarea && form && !textarea.hasAttribute('readonly') ? { textarea, form } : null
}

/** The check as a POST to DokuWiki's ajax.php with the form's page id and security token. Resolves with the API's data object. */
export function makeRequest({ url, form, fetchFn = fetch }) {
    return async ({ text }) => {
        let response

        try {
            response = await fetchFn(url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
                body: new URLSearchParams({
                    call: 'plugin_aidetector',
                    id: form.querySelector('input[name=id]')?.value ?? '',
                    sectok: form.querySelector('input[name=sectok]')?.value ?? '',
                    text,
                }),
            })
        } catch (e) {
            throw new DetectorError(0, 'Could not reach the AI detector.')
        }

        const body = await response.json().catch(() => null)

        if (!response.ok || !body?.success) {
            throw new DetectorError(response.status, body?.error?.message)
        }

        return body.data
    }
}

export const ajaxUrl = (base = globalThis.DOKU_BASE ?? '/') => `${base}lib/exe/ajax.php`

export function init(doc, { fetchFn = fetch, url = ajaxUrl() } = {}) {
    const editor = findEditor(doc)

    if (!editor || doc.querySelector('.aid-panel')) {
        return null
    }

    const panel = doc.createElement('div')
    const root = doc.createElement('div')

    panel.className = 'aid-panel'
    // A read-only copy of the text: the marks are drawn on it. It stays hidden until the first check.
    root.className = 'aid-text'
    root.hidden = true
    panel.append(root)

    const blocks = () => {
        const lines = wikiBlocks(editor.textarea.value)

        root.hidden = false

        // Rebuilt only when the text changed, so the layer and the marks on an unchanged copy stay.
        if (lines.join('\n') !== Array.from(root.children, (p) => p.textContent).join('\n')) {
            root.replaceChildren(
                ...lines.map((line) => {
                    const p = doc.createElement('p')

                    p.textContent = line

                    return p
                }),
            )
        }

        return Array.from(root.children, (el) => ({ el, text: el.textContent }))
    }

    const detector = createController({
        source: 'dokuwiki-ai-detector',
        options: { request: makeRequest({ url, form: editor.form, fetchFn }) },
        root: () => root,
        blocks,
        placeBar: (bar) => panel.append(bar),
    })

    let timer = 0

    editor.textarea.addEventListener('input', () => {
        clearTimeout(timer)
        timer = setTimeout(() => !root.hidden && detector.refresh(), 300)
    })
    editor.textarea.after(panel)

    return detector
}

if (typeof document !== 'undefined' && document.getElementById && typeof window !== 'undefined') {
    let detector = null

    // The toolbar button (added by action.php) runs the same check as the bar's button. DokuWiki looks this function up
    // when it builds the toolbar, so it is defined now and the detector is made once the page is parsed.
    window.tb_aidetector = () => {
        detector?.check()

        return false
    }

    const start = () => {
        detector = init(document)
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start)
    } else {
        start()
    }
}
