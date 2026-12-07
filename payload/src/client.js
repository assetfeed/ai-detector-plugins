import { useConfig, useDocumentInfo, useForm } from '@payloadcms/ui'
import { useEffect, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'
import { createBar } from '../../packages/core/src/bar.js'
import { kindOf, percent } from '../../packages/core/src/marks.js'
import { collectLines, passages } from './collect.js'

const SCOPE = '.aid-payload'
const t = (text, ...args) => String(text).replace(/\{(\d+)\}/g, (m, i) => (i in args ? args[i] : m))
const LABEL = { ai: 'Likely AI', unsure: 'Unsure' }
const COLOR = { ai: 'oklch(64.6% 0.222 41.116)', unsure: 'oklch(76.9% 0.188 70.08)' }

/** The box in the sidebar of the edit view: the bar of the shared UI, and the flagged passages under it. */
export function AiDetectorField() {
    const { config, getEntityConfig } = useConfig()
    const { collectionSlug, id } = useDocumentInfo()
    const form = useForm()
    const host = useRef(null)
    const bar = useRef(null)
    const state = useRef({ status: 'idle', view: 'highlight', kind: null, percent: 0, checkedAt: null, dark: false })
    const [report, setReport] = useState({ error: null, list: [], view: 'highlight' })
    const lines = useRef([])

    const draw = (patch) => {
        Object.assign(state.current, patch)
        bar.current?.render(state.current)
    }

    async function run() {
        const collection = getEntityConfig({ collectionSlug })
        const sent = collectNow()

        lines.current = sent
        draw({ status: 'busy' })
        setReport((r) => ({ ...r, error: null }))

        try {
            const response = await fetch(`${config.serverURL ?? ''}${config.routes.api}/${collectionSlug}/ai-detector`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, lines: sent }),
            })
            const body = await response.json().catch(() => null)

            if (!response.ok || !body?.data) throw new Error(body?.error || 'The AI check failed. Try again later.')

            draw({ status: 'ok', kind: kindOf(body.data) ?? 'unsure', percent: percent(body.data.ai_fraction), checkedAt: new Date() })
            setReport((r) => ({ ...r, error: null, list: passages(sent, body.data) }))
        } catch (e) {
            draw({ status: 'idle' })
            setReport((r) => ({ ...r, error: e.message, list: [] }))
        }

        function collectNow() {
            return collectLines(collection?.fields, form.getData())
        }
    }

    const runRef = useRef(run)

    runRef.current = run

    useEffect(() => {
        const doc = host.current.ownerDocument
        const b = createBar({
            doc,
            scope: SCOPE,
            t,
            onRun: () => runRef.current(),
            onView: (view) => {
                draw({ view })
                setReport((r) => ({ ...r, view }))
            },
        })

        bar.current = b
        host.current.prepend(b.el)
        draw({ dark: doc.documentElement.dataset.theme === 'dark' })

        return () => b.remove()
    }, [])

    const shown = report.view !== 'off'

    return jsxs('div', {
        className: 'aid-payload field-type',
        ref: host,
        children: [
            report.error && jsx('p', { role: 'alert', style: { color: 'var(--theme-error-500)', margin: '8px 0 0' }, children: report.error }),
            state.current.status === 'ok' &&
                shown &&
                (report.list.length === 0
                    ? jsx('p', { style: { margin: '8px 0 0' }, children: 'No passage was flagged.' })
                    : jsx('ul', {
                          className: 'aid-passages',
                          style: { listStyle: 'none', margin: '8px 0 0', padding: 0 },
                          children: report.list.map((p, i) =>
                              jsxs(
                                  'li',
                                  {
                                      style: { borderLeft: `3px solid ${COLOR[p.verdict]}`, padding: '2px 0 2px 8px', margin: '0 0 8px', fontSize: 13 },
                                      children: [
                                          jsx('strong', { children: LABEL[p.verdict] }),
                                          ` (${p.score}%, ${p.words} words)`,
                                          jsx('div', { style: { opacity: 0.8 }, children: p.excerpt }),
                                      ],
                                  },
                                  i,
                              ),
                          ),
                      })),
        ],
    })
}
