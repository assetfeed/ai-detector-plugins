import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
const ok = (data) => async () => ({ ok: true, status: 200, json: async () => ({ success: true, data }) })

// The real Jodit runs in jsdom, not in a browser: layout (sizes) is not computed there.
const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { pretendToBeVisual: true })

for (const key of Object.getOwnPropertyNames(dom.window)) {
    if (!(key in globalThis)) {
        try { globalThis[key] = dom.window[key] } catch { /* read-only global */ }
    }
}

for (const key of ['window', 'document', 'navigator']) {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true })
}

const { Jodit } = createRequire(import.meta.url)('jodit/es2021/jodit.js')
const { DEFAULT_ENDPOINT, register } = await import('../src/index.js')

register(Jodit)

let editor
let realFetch

/** A fresh Jodit with the plugin and the button in the toolbar; the text is two paragraphs. */
function make(aiDetector = { request: async () => answer }) {
    dom.window.document.body.innerHTML = '<textarea id="e"></textarea>'
    editor = Jodit.make('#e', { buttons: ['bold', 'aiDetector'], aiDetector, toolbarAdaptive: false })
    editor.value = `<p>${LONG}</p><p>second line</p>`

    return editor.aiDetector
}

beforeEach(() => {
    realFetch = globalThis.fetch
})
afterEach(() => {
    editor?.destruct()
    editor = null
    globalThis.fetch = realFetch
})

test('the default endpoint is the AssetFeed detector', () => {
    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
})

test('the plugin starts with the editor, adds the toolbar button, and puts the bar in the editor box', () => {
    const d = make()

    assert.ok(d)
    assert.ok(editor.container.querySelector('[aria-label="Check for AI writing"], .jodit-icon_ai-detector'))
    assert.ok(editor.workplace.nextElementSibling?.querySelector('button'))
})

test('a check posts one line per block with the key; marks stay out of the HTML and the history', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return ok(answer)()
    }

    const d = make({ apiKey: 'k-123' })
    const html = editor.value
    const undo = editor.history.length

    await d.check()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(d.state.status, 'ok')
    assert.equal(d.state.percent, 62)
    assert.equal(editor.value, html)
    assert.equal(editor.history.length, undo)
    assert.ok(editor.editor.previousElementSibling?.classList.contains('aid-marks'))
})

test('the toolbar button runs the check', async () => {
    let asked = 0

    make({ request: async () => { asked += 1; return answer } })
    editor.container.querySelector('.jodit-toolbar-button__button[aria-label="Check for AI writing"]')?.click()
    await new Promise((resolve) => setTimeout(resolve, 20))
    assert.equal(asked, 1)
})

test('an edit drops the marks and the bar asks for a recheck', async () => {
    const d = make()

    await d.check()
    assert.equal(d.state.status, 'ok')
    editor.value = `<p>${LONG} changed</p><p>second line</p>`
    assert.equal(d.state.status, 'stale')
    assert.equal(d.state.result, null)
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

    const d = make({})

    await d.check()
    assert.equal(d.state.status, 'idle')
    assert.equal(d.state.notice.type, 'error')
})

test('destroying the editor destroys the controller and removes its layer, bar and styles', async () => {
    const d = make()

    await d.check()

    const ed = editor
    const bar = ed.workplace.nextElementSibling

    ed.destruct()
    editor = null
    assert.equal(ed.aiDetector, null)
    assert.equal(bar.isConnected, false)
    assert.equal(dom.window.document.querySelector('.aid-marks'), null)
})
