/**
 * Hidden characters and look-alike letters of an editor's text, found on the page's DOM so each one can be drawn where it sits.
 *
 * The text is read the way collectBlocks() reads it (one unit per block, a <br> or a nested block ends a unit), but raw: the
 * check's lines collapse whitespace, which would swallow exactly the spaces this looks for. The scan makes no request and costs no
 * credits; it runs on the page's own text, after a change, once typing has paused.
 */

import { findSuspicious } from './hidden.js'
import { BLOCKS } from './marks.js'

// What editors put into their own DOM that is not the author's text: caret containers and fillers (zero width on purpose).
export const EDITOR_INTERNALS = '[data-mce-bogus],[data-mce-caret],[data-slate-zero-width],[data-cke-filler],.ProseMirror-separator,.ProseMirror-trailingBreak,script,style'

// CKEditor 5 keeps its caret in a run of seven word joiners at the start of a text node.
const CKEDITOR_FILLER = '⁠'.repeat(7)

/** Hidden characters and look-alikes at most this many are drawn; the count still says them all. */
export const MAX_DRAWN = 400

/**
 * @param {Element} root  the element that holds the text
 * @param {{exclude?: string}} [options]  exclude: a selector of elements whose text is not the author's
 * @returns {{kind: string, codepoint: string, cp: number, name: string, node: Text, offset: number, length: number}[]}
 *   one per character, in document order; node and offset are where it sits
 */
export function scanFlags(root, { exclude = '' } = {}) {
    const skip = [EDITOR_INTERNALS, exclude].filter(Boolean).join(',')
    const found = []

    const unit = (el) => {
        let text = ''
        let segments = []

        const flush = () => {
            for (const hit of findSuspicious(text)) {
                let at = segments.length - 1

                while (at > 0 && segments[at].start > hit.index) {
                    at--
                }

                const segment = segments[at]
                const offset = segment ? hit.index - segment.start : -1

                if (segment && offset >= 0 && offset < segment.node.data.length) {
                    found.push({ kind: hit.kind, codepoint: hit.codepoint, cp: parseInt(hit.codepoint.slice(2), 16), name: hit.name, node: segment.node, offset, length: hit.length })
                }
            }

            text = ''
            segments = []
        }

        const walk = (node) => {
            for (const child of node.childNodes) {
                if (child.nodeType === 3) {
                    // The caret filler is kept in the text as plain spaces so the positions after it stay true.
                    const filler = child.data.startsWith(CKEDITOR_FILLER)
                    // The block editor keeps its caret in an empty paragraph as a lone U+FEFF.
                    const placeholder = child.data === '\ufeff' && node.textContent === '\ufeff'

                    segments.push({ node: child, start: text.length })
                    text += placeholder ? ' ' : filler ? ' '.repeat(CKEDITOR_FILLER.length) + child.data.slice(CKEDITOR_FILLER.length) : child.data
                } else if (child.nodeType === 1) {
                    if (child.matches(skip)) {
                        continue
                    }

                    if (child.tagName === 'BR') {
                        text += ' '
                    } else if (child.matches(BLOCKS)) {
                        flush()
                        unit(child)
                    } else {
                        walk(child)
                    }
                }
            }
        }

        walk(el)
        flush()
    }

    unit(root)

    return found
}

/** The same flags as a plain summary for a bar or a custom UI: { hidden, homoglyph }. */
export function countFlags(flags) {
    const count = { hidden: 0, homoglyph: 0 }

    for (const flag of flags) {
        count[flag.kind]++
    }

    return count
}

/**
 * Runs the scan after the text changed, once typing paused, on its own: the editor's events are not needed, a MutationObserver
 * on the editable element tells. schedule() is for the adapter to say "look again" (the editable was replaced, a tab switched).
 *
 * @param {object} o
 * @param {() => Element|null} o.root  the editable element now, null while there is none
 * @param {(flags: object[]) => void} o.onChange  the flags after a scan that found some, or that no longer finds the ones before
 * @param {string} [o.exclude]  see scanFlags
 * @param {number} [o.delay]  ms of quiet before a scan
 */
export function createFlagScanner({ root, onChange, exclude = '', delay = 400 }) {
    let flags = []
    let timer = 0
    let observer = null
    let observed = null
    let destroyed = false

    function watch(el) {
        if (el === observed) {
            return
        }

        observer?.disconnect()
        observer = null
        observed = el

        const Observer = el?.ownerDocument?.defaultView?.MutationObserver ?? globalThis.MutationObserver

        if (el && Observer) {
            observer = new Observer(schedule)
            observer.observe(el, { childList: true, characterData: true, subtree: true })
        }
    }

    function scan() {
        clearTimeout(timer)
        timer = 0

        if (destroyed) {
            return flags
        }

        const el = root()?.isConnected ? root() : null
        const next = el ? scanFlags(el, { exclude }) : []
        const changed = next.length > 0 || flags.length > 0

        watch(el)
        flags = next

        if (changed) {
            onChange(flags)
        }

        return flags
    }

    function schedule() {
        if (destroyed) {
            return
        }

        watch(root()?.isConnected ? root() : null)
        clearTimeout(timer)
        timer = setTimeout(scan, delay)
    }

    return {
        schedule,
        scan,
        flags: () => flags,
        destroy() {
            destroyed = true
            clearTimeout(timer)
            observer?.disconnect()
            observer = null
            flags = []
        },
    }
}
