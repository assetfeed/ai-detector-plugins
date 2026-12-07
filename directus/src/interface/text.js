/** The lines of text to check, taken from the values of an item's text fields as they stand in the form. */

export const TEXT_INTERFACES = ['input-rich-text-html', 'input-rich-text-md', 'input-multiline']

const BLOCK = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,figcaption,div'
const collapse = (s) => s.replace(/\s+/g, ' ').trim()

/** One line per leaf block of the HTML. DOMParser builds an inert document, so nothing in the markup runs. */
export function htmlLines(html, parse = (s) => new DOMParser().parseFromString(s, 'text/html')) {
    const doc = parse(String(html))

    doc.querySelectorAll('script,style').forEach((el) => el.remove())

    return Array.from(doc.querySelectorAll(BLOCK))
        .filter((el) => !el.querySelector(BLOCK))
        .map((el) => collapse(el.textContent))
        .filter(Boolean)
}

/** One line per paragraph of Markdown or plain text: markers and link targets are dropped, code and images are skipped. */
export function markdownLines(md) {
    const out = []
    let para = []
    let fence = false
    const flush = () => {
        if (para.length) out.push(collapse(para.join(' ')))
        para = []
    }

    for (const raw of String(md).split(/\r?\n/)) {
        if (/^\s*(```|~~~)/.test(raw)) {
            flush()
            fence = !fence
            continue
        }

        const line = raw
            .replace(/^\s*(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/, '\0') // a marker starts a new line
            .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replace(/[`*_~]+/g, '')

        if (fence || line.trim() === '') {
            flush()
            continue
        }

        if (line.startsWith('\0')) flush()
        para.push(line.replace(/\0/g, ''))
    }

    flush()

    return out
}

/** @param {object[]} fields  the collection's fields, from the fields store  @param {object} values  the form's values */
export function collectLines(fields, values) {
    return fields.flatMap((field) => {
        const value = values?.[field.field]
        const kind = field.meta?.interface

        if (typeof value !== 'string' || !TEXT_INTERFACES.includes(kind)) return []

        return kind === 'input-rich-text-html' ? htmlLines(value) : markdownLines(value)
    })
}
