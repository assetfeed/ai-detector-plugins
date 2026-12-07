import { createElement as h, useEffect, useRef } from 'react'
import { unstable_useContentManagerContext as useContentManagerContext, useFetchClient } from '@strapi/strapi/admin'
import { DetectorError } from '@assetfeed/ai-detector-core/api.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'
import { collectLines } from './text.js'

/** The check as a POST to the plugin's admin route; the admin client adds the admin's bearer token. Resolves with the API's data object. */
export function makeRequest({ post, uid }) {
    return async ({ text }) => {
        try {
            const res = await post('/ai-detector/check', { uid, text })

            return res.data.data
        } catch (e) {
            const status = e?.response?.status ?? e?.status ?? 0

            throw new DetectorError(status, e?.response?.data?.error?.message ?? e?.error?.message ?? 'Could not reach the AI detector.')
        }
    }
}

function Inner() {
    const { contentType, components, form, model } = useContentManagerContext()
    const { post } = useFetchClient()
    const slot = useRef(null)
    const root = useRef(null)
    const detector = useRef(null)
    const latest = useRef({})
    const lines = collectLines(form?.values, contentType?.attributes, components)

    latest.current = { lines, post, model }

    useEffect(() => {
        const doc = slot.current.ownerDocument
        let active = false
        const blocks = () => {
            active = true
            root.current.hidden = false

            const wanted = latest.current.lines

            // Rebuilt only when the text changed, so the marks on an unchanged copy stay.
            if (wanted.join('\n') !== Array.from(root.current.children, (p) => p.textContent).join('\n')) {
                root.current.replaceChildren(
                    ...wanted.map((line) => {
                        const p = doc.createElement('p')

                        p.textContent = line
                        p.style.margin = '0 0 6px'

                        return p
                    }),
                )
            }

            return Array.from(root.current.children, (el) => ({ el, text: el.textContent }))
        }

        detector.current = createController({
            source: 'strapi-ai-detector',
            options: { request: ({ text }) => makeRequest({ post: (...a) => latest.current.post(...a), uid: latest.current.model })({ text }) },
            root: () => root.current,
            blocks,
            placeBar: (bar) => slot.current.append(bar),
        })
        detector.current.active = () => active

        return () => detector.current?.destroy()
    }, [])

    // The form changed: an answer is kept only while the text is the one it was made for.
    const text = lines.join('\n')

    useEffect(() => {
        detector.current?.active() && detector.current.refresh()
    }, [text])

    return h(
        'div',
        { style: { width: '100%' } },
        h('div', { ref: root, hidden: true, style: { padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 4, maxHeight: 360, overflow: 'auto', background: '#fff', color: '#111827', fontSize: 13, marginBottom: 8 } }),
        h('div', { ref: slot }),
    )
}

export const AiDetectorPanel = () => ({ title: 'AI detector', content: h(Inner) })
