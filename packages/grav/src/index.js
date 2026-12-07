/**
 * The AI detector in Grav Admin. A "Check for AI" bar under the Markdown editor of a page: the editor's text goes to the admin's
 * own task (which adds the API key on the server) and the answer is drawn on a read-only copy of the text under the editor.
 * The editor itself is never touched, so the marks cannot enter the page file or the editor's undo history.
 */

import { DetectorError } from '@assetfeed/ai-detector-core/api.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'

const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/

const inline = (line) =>
    line
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, '')
        .replace(/[*_`~]+/g, '')
        .replace(/\s+/g, ' ')
        .trim()

/**
 * The prose lines of Markdown: one per paragraph, heading, list item or quote line. Code blocks, rules and blank lines are left out.
 * shortcut: a light line reader, not a Markdown parser (no tables or nested quotes); upgrade if checks on such pages read badly.
 */
export function markdownBlocks(markdown) {
    const lines = []
    let paragraph = []
    let fence = null

    const flush = () => {
        const text = inline(paragraph.join(' '))

        if (text) {
            lines.push(text)
        }

        paragraph = []
    }

    for (const raw of String(markdown).split(/\r?\n/)) {
        const marker = raw.match(/^\s*(```+|~~~+)/)?.[1]

        if (fence) {
            fence = marker && marker[0] === fence[0] && marker.length >= fence.length ? null : fence
            continue
        }

        if (marker) {
            flush()
            fence = marker
            continue
        }

        const line = raw.replace(/^\s*(?:>\s?)+/, '')

        if (line.trim() === '' || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
            flush()
        } else if (/^\s*#{1,6}\s/.test(line)) {
            flush()
            paragraph.push(line.replace(/^\s*#{1,6}\s+/, '').replace(/\s+#+\s*$/, ''))
            flush()
        } else if (LIST_ITEM.test(line)) {
            flush()
            paragraph.push(line.replace(LIST_ITEM, ''))
        } else {
            paragraph.push(line)
        }
    }

    flush()

    return lines
}

/** The Markdown field of the page and the CodeMirror 5 on it. Admin builds the editor from the textarea, which stays hidden. */
export function findEditor(doc) {
    const textarea = doc.querySelector('textarea[name="data[content]"]')
    const field = textarea?.closest('.form-field') ?? textarea?.parentElement

    return textarea ? { textarea, field, cm: field?.querySelector('.CodeMirror')?.CodeMirror ?? null } : null
}

/** The check as a POST of the admin's form fields to the plugin's task URL. Resolves with the API's data object. */
export function makeRequest({ url, nonce, fetchFn = fetch }) {
    return async ({ text }) => {
        let response

        try {
            response = await fetchFn(url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
                body: new URLSearchParams({ task: 'aidetector', 'admin-nonce': nonce, text }),
            })
        } catch (e) {
            throw new DetectorError(0, 'Could not reach the AI detector.')
        }

        const body = await response.json().catch(() => null)

        if (!response.ok || !body?.success) {
            throw new DetectorError(response.status, body?.error?.message || body?.message)
        }

        return body.data
    }
}

/**
 * Where the task is posted. Not the page's own URL: with Flex Objects (shipped with Grav + Admin) the "pages" view is
 * blacklisted for Admin's task controller, so onAdminTaskExecute never fires there and the answer is an empty "null".
 * The plugins view is not claimed by Flex, and the route's own checks do not depend on the view.
 */
export const taskUrl = (base = globalThis.GravAdmin?.config?.base_url_relative ?? '/admin') => `${base}/plugins/ai-detector`

export function init(doc, { fetchFn = fetch, nonce = globalThis.GravAdmin?.config?.admin_nonce ?? '' } = {}) {
    const editor = findEditor(doc)

    if (!editor || doc.querySelector('.aid-panel')) {
        return null
    }

    const text = () => (editor.cm ? editor.cm.getValue() : editor.textarea.value)
    const panel = doc.createElement('div')
    const root = doc.createElement('div')
    let active = false

    panel.className = 'aid-panel'
    panel.style.cssText = 'margin-top:8px'
    // A read-only copy of the text: the marks are drawn on it. It stays hidden until the first check.
    root.className = 'aid-text'
    root.hidden = true
    root.style.cssText = 'padding:8px 12px;border:1px solid #d1d5db;border-radius:4px;max-height:360px;overflow:auto;background:#fff;color:#111827'
    panel.append(root)

    const blocks = () => {
        const lines = markdownBlocks(text())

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
        source: 'grav-ai-detector',
        options: { request: makeRequest({ url: taskUrl(), nonce, fetchFn }) },
        root: () => root,
        // The copy is shown from the first check on; before that the editor's text is only read when the button is pressed.
        blocks: () => {
            active = true
            root.hidden = false

            return blocks()
        },
        placeBar: (bar) => panel.append(bar),
    })

    let timer = 0
    const onChange = () => {
        clearTimeout(timer)
        timer = setTimeout(() => active && detector.refresh(), 300)
    }

    editor.cm?.on('change', onChange)
    editor.textarea.addEventListener('input', onChange)
    editor.field.after(panel)

    return detector
}

if (typeof document !== 'undefined' && document.querySelector) {
    // Admin builds the editor after the page is parsed: wait (up to 10 s) for the content field to get its CodeMirror.
    let tries = 0
    const timer = setInterval(() => {
        if (findEditor(document)?.cm || ++tries > 40) {
            clearInterval(timer)
            init(document)
        }
    }, 250)
}
