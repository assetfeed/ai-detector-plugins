import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { answer, value } from './helpers.js'

const { createElement: h, act, useEffect } = await import('react')
const { createRoot } = await import('react-dom/client')
const { createEditor, Transforms } = await import('slate')
const { Slate, Editable, withReact } = await import('slate-react')
const { attachAiDetector } = await import('../src/slate.js')

let root

afterEach(async () => {
    await act(async () => root?.unmount())
    root = null
    document.querySelectorAll('.aid-marks, style').forEach((el) => el.remove())
})

test('plain Slate: the helper checks, marks and drops the marks on edit', async () => {
    const editor = withReact(createEditor())
    let detector

    const App = () => {
        useEffect(() => {
            detector = attachAiDetector(editor, { request: async () => answer })

            return () => detector.destroy()
        }, [])

        return h(Slate, { editor, initialValue: value() }, h(Editable))
    }

    root = createRoot(document.getElementById('app'))
    await act(async () => root.render(h(App)))

    await act(async () => detector.check())
    assert.equal(detector.state.status, 'ok')
    assert.ok(document.querySelector('[contenteditable]').previousElementSibling?.classList.contains('aid-marks'))

    await act(async () => { Transforms.insertText(editor, '!', { at: { path: [1, 0], offset: 0 } }) })
    await act(async () => {})
    assert.equal(detector.state.status, 'stale')
})
