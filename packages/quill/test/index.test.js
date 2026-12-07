import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { JSDOM } from 'jsdom'

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
const ok = (data) => async () => ({ ok: true, status: 200, json: async () => ({ success: true, data }) })

// Quill needs a DOM before it is imported. The real Quill runs in jsdom; layout (sizes) is not computed there.
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true })

for (const key of ['window', 'document', 'navigator', 'MutationObserver', 'Node', 'Element', 'HTMLElement', 'Text', 'Range', 'getComputedStyle', 'requestAnimationFrame', 'DOMParser', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent']) {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true })
}

const { default: Quill } = await import('quill')
const { AiDetector, DEFAULT_ENDPOINT, register } = await import('../src/index.js')

register(Quill)

let quill
let realFetch

/** A fresh Quill (snow theme) with the module; the text is two lines. */
function make(options = { request: async () => answer }) {
    dom.window.document.body.innerHTML = '<div id="editor"></div>'
    quill = new Quill('#editor', { theme: 'snow', modules: { aiDetector: options } })
    quill.setText(`${LONG}\nsecond line\n`)

    return quill.getModule('aiDetector')
}

beforeEach(() => {
    realFetch = globalThis.fetch
})
afterEach(() => {
    quill?.getModule('aiDetector')?.destroy()
    globalThis.fetch = realFetch
})

test('the default endpoint is the AssetFeed detector', () => {
    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
})

test('Quill.register makes the module available under modules/aiDetector, with the bar under the editor', () => {
    const m = make()

    assert.ok(m instanceof AiDetector)
    assert.ok(quill.container.nextElementSibling?.querySelector('button'))
})

test('a check posts one line per block with the key; marks stay out of the Delta, the HTML and the history', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return ok(answer)()
    }

    const m = make({ apiKey: 'k-123' })
    const delta = JSON.stringify(quill.getContents())
    const html = quill.root.innerHTML
    const undo = quill.history.stack.undo.length

    await m.check()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(m.state.status, 'ok')
    assert.equal(m.state.percent, 62)
    assert.equal(JSON.stringify(quill.getContents()), delta)
    assert.equal(quill.root.innerHTML, html)
    assert.equal(quill.history.stack.undo.length, undo)
    assert.ok(quill.root.previousElementSibling?.classList.contains('aid-marks'))
})

test('an edit drops the marks and the bar asks for a recheck', async () => {
    const m = make()

    await m.check()
    assert.equal(m.state.status, 'ok')
    quill.insertText(0, 'x ', 'user')
    assert.equal(m.state.status, 'stale')
    assert.equal(m.state.result, null)
})

test('a proxy endpoint gets the text without a key header', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return ok(answer)()
    }

    await make({ endpoint: '/my-proxy/ai-check' }).check()
    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)
})

test('a 401 shows a message and leaves no marks', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    const m = make({})

    await m.check()
    assert.equal(m.state.status, 'idle')
    assert.equal(m.state.notice.type, 'error')
})

test('destroy removes the bar and stops listening', () => {
    const m = make()

    m.destroy()
    assert.equal(quill.container.nextElementSibling, null)
    quill.insertText(0, 'x ', 'user')
    assert.equal(m.state.status, 'idle')
})
