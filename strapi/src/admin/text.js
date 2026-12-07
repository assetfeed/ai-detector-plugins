/**
 * The lines of an entry: one per paragraph, heading, list item or quote. Read from the form values of the
 * text, rich text (Markdown), blocks, component and dynamic zone fields; titles, slugs and other fields are not sent.
 */

const collapse = (s) => String(s).replace(/\s+/g, ' ').trim()
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/

const inline = (line) =>
    collapse(
        line
            .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
            .replace(/<[^>]+>/g, '')
            .replace(/[*_`~]+/g, ''),
    )

/** shortcut: a light line reader, not a Markdown parser (no tables or nested quotes); upgrade if checks on such entries read badly. */
export function markdownLines(markdown) {
    const lines = []
    let paragraph = []
    let fence = null
    const flush = () => {
        const text = inline(paragraph.join(' '))

        text && lines.push(text)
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

const inlineText = (nodes) => (Array.isArray(nodes) ? nodes : []).map((n) => (n?.type === 'text' ? n.text ?? '' : inlineText(n?.children))).join('')

/** The Strapi Blocks value: paragraph, heading, quote and list items are lines; code and images are not. */
export function blockLines(blocks) {
    const out = []
    const walk = (node) => {
        if (['paragraph', 'heading', 'quote', 'list-item'].includes(node?.type)) {
            const text = collapse(inlineText(node.children))

            text && out.push(text)
        } else if (node?.type === 'list') {
            node.children?.forEach(walk)
        }
    }

    ;(Array.isArray(blocks) ? blocks : []).forEach(walk)

    return out
}

/**
 * @param {object} values  the form values
 * @param {object} attributes  the schema's attributes
 * @param {object} components  uid -> component schema
 */
export function collectLines(values, attributes, components = {}) {
    const out = []

    for (const [name, attr] of Object.entries(attributes ?? {})) {
        const value = values?.[name]

        if (value == null) continue

        if (attr.type === 'richtext') {
            out.push(...markdownLines(value))
        } else if (attr.type === 'text') {
            String(value).split(/\r?\n/).map(collapse).filter(Boolean).forEach((l) => out.push(l))
        } else if (attr.type === 'blocks') {
            out.push(...blockLines(value))
        } else if (attr.type === 'component') {
            const schema = components[attr.component]?.attributes

            ;(attr.repeatable ? value : [value]).forEach((v) => out.push(...collectLines(v, schema, components)))
        } else if (attr.type === 'dynamiczone' && Array.isArray(value)) {
            value.forEach((v) => out.push(...collectLines(v, components[v?.__component]?.attributes, components)))
        }
    }

    return out
}
