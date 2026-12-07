/** Turns the form data of a document into the lines the detector gets, and the answer back into a list of passages. */

const INLINE = new Set(['text', 'linebreak', 'tab', 'link', 'autolink'])
const SKIP = new Set(['title', 'slug', 'email'])
const clean = (s) => String(s ?? '').split(/\s+/).filter(Boolean).join(' ')
const isBlock = (n) => Array.isArray(n?.children) && !INLINE.has(n.type)

function inlineText(node) {
    if (node.type === 'text') return node.text ?? ''
    if (node.type === 'linebreak' || node.type === 'tab') return ' '
    return (node.children ?? []).map(inlineText).join('')
}

/** One line per paragraph, heading, list item or quote of a Lexical editor state. Uploads and other nodes without text are left out. */
export function lexicalLines(state) {
    const out = []
    const walk = (node) => {
        const blocks = (node.children ?? []).filter(isBlock)

        if (blocks.length) {
            blocks.forEach(walk)
        } else if (node !== state.root) {
            out.push(clean(inlineText(node)))
        }
    }

    if (state?.root?.type === 'root') walk(state.root)

    return out.filter(Boolean)
}

/**
 * Lines of the text, richText and textarea fields (and text fields except title, slug and email) of a document, in field order.
 * @param {object[]} fields  the client field config
 * @param {object} data  the form values
 */
export function collectLines(fields, data) {
    const out = []

    for (const f of fields ?? []) {
        const v = f.name ? data?.[f.name] : data

        if (f.type === 'richText') {
            out.push(...lexicalLines(v))
        } else if ((f.type === 'textarea' || (f.type === 'text' && !SKIP.has(f.name))) && typeof v === 'string' && !f.hasMany) {
            out.push(...v.split('\n').map(clean).filter(Boolean))
        } else if (f.type === 'tabs') {
            for (const tab of f.tabs ?? []) out.push(...collectLines(tab.fields, tab.name ? data?.[tab.name] : data))
        } else if (f.type === 'array') {
            for (const row of Array.isArray(v) ? v : []) out.push(...collectLines(f.fields, row))
        } else if (f.type === 'blocks') {
            for (const row of Array.isArray(v) ? v : []) {
                const block = (f.blocks ?? []).find((b) => b.slug === row?.blockType)

                if (block) out.push(...collectLines(block.fields, row))
            }
        } else if (f.fields && ['group', 'row', 'collapsible'].includes(f.type)) {
            out.push(...collectLines(f.fields, v ?? (f.name ? undefined : data)))
        }
    }

    return out
}

const EXCERPT = 400

/** The flagged (AI or unsure) windows with the text of the lines they cover. */
export function passages(lines, data) {
    const out = []

    for (const w of data?.windows ?? []) {
        const verdict = String(w?.verdict ?? '').toUpperCase()

        if (verdict !== 'AI' && verdict !== 'UNSURE') continue

        let excerpt = (w.paragraphs ?? []).map((i) => lines[i]).filter(Boolean).join(' ')

        if (excerpt.length > EXCERPT) excerpt = `${excerpt.slice(0, EXCERPT).replace(/\s+\S*$/, '')}…`

        out.push({ verdict: verdict.toLowerCase(), words: w.words, score: Math.round((Number(w.score) || 0) * 100), excerpt })
    }

    return out
}
