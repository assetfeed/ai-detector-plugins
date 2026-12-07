import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { answer, LONG, value } from './helpers.js'

const { createElement: h, act } = await import('react').then((r) => ({ createElement: r.createElement, act: r.act }))
const { createRoot } = await import('react-dom/client')
const { Plate, PlateContent, createPlateEditor } = await import('platejs/react')
const { AiDetectorPlugin, DEFAULT_ENDPOINT, getAiDetector } = await import('../src/index.js')
const { Transforms } = await import('slate')

let root
let realFetch

beforeEach(() => { realFetch = globalThis.fetch })
afterEach(async () => {
    await act(async () => root?.unmount())
    root = null
    document.querySelectorAll('.aid-marks, style').forEach((el) => el.remove())
    globalThis.fetch = realFetch
})

async function mount(options = {}, lines) {
    const editor = createPlateEditor({ plugins: [AiDetectorPlugin.configure({ options })], value: value(lines) })

    root = createRoot(document.getElementById('app'))
    await act(async () => root.render(h(Plate, { editor }, h(PlateContent))))

    return editor
}

test('the plugin attaches a detector to the mounted editor and puts the bar after the editor host', async () => {
    const editor = await mount()
    const el = document.querySelector('[contenteditable]')

    assert.ok(getAiDetector(editor))
    assert.ok(el.parentElement.nextElementSibling, 'bar follows the host')
})

test('a check posts one line per block with the key and marks the long block, and leaves the Slate value alone', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const editor = await mount({ apiKey: 'k-123' })
    const detector = getAiDetector(editor)
    const before = JSON.stringify(editor.children)
    const html = document.querySelector('[contenteditable]').innerHTML

    await act(async () => detector.check())

    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector.state.status, 'ok')
    assert.equal(detector.state.percent, 62)
    assert.ok(document.querySelector('[contenteditable]').previousElementSibling?.classList.contains('aid-marks'))
    assert.equal(JSON.stringify(editor.children), before)
    assert.equal(document.querySelector('[contenteditable]').innerHTML, html)
})

test('a custom endpoint gets the text without a key header', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const editor = await mount({ endpoint: '/my-proxy/ai-check' })

    await act(async () => getAiDetector(editor).check())

    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)
})

test('a 401 shows a message and leaves no marks', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    const editor = await mount()

    await act(async () => getAiDetector(editor).check())

    assert.equal(getAiDetector(editor).state.status, 'idle')
    assert.equal(getAiDetector(editor).state.notice.type, 'error')
})

test('an edit after an answer drops the marks', async () => {
    const editor = await mount({ request: async () => answer })
    const detector = getAiDetector(editor)

    await act(async () => detector.check())
    assert.equal(detector.state.status, 'ok')

    await act(async () => { Transforms.insertText(editor, '!', { at: { path: [1, 0], offset: 0 } }) })
    await act(async () => {})
    assert.equal(detector.state.status, 'stale')
    assert.equal(detector.state.result, null)
})

test('unmounting removes the bar and the layer', async () => {
    const editor = await mount({ request: async () => answer })

    await act(async () => getAiDetector(editor).check())
    assert.ok(document.querySelector('.aid-marks'))

    await act(async () => root.unmount())
    root = null
    assert.equal(document.querySelector('.aid-marks'), null)
    assert.equal(getAiDetector(editor), null)
})
