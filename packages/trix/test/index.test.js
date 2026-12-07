import assert from 'node:assert/strict'
import { afterEach, before, beforeEach, test } from 'node:test'
import { installDom } from './dom.js'

installDom('<!doctype html><html><head></head><body><form><input id="body" type="hidden"><trix-editor input="body"></trix-editor></form></body></html>')

// Trix 2.x itself, run in jsdom: it defines <trix-editor> and renders the document as it does in a browser.
await import('trix')

const { DEFAULT_ENDPOINT, attach, autoAttach } = await import('../src/index.js')

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

let element
let detectors
let realFetch

before(async () => {
    element = document.querySelector('trix-editor')
    await tick(100)
})
beforeEach(async () => {
    detectors = []
    realFetch = globalThis.fetch
    element.editor.loadHTML(`<div>${LONG}</div><div>second line</div>`)
    await tick()
})
afterEach(() => {
    detectors.forEach((d) => d.destroy())
    globalThis.fetch = realFetch
})

const painterFake = class {
    constructor() { this.updates = [] }
    update(u) { this.updates.push(u) }
    destroy() {}
}

function setup(options = {}) {
    const painters = []
    const detector = attach(element, options, {
        Painter: class extends painterFake { constructor(o) { super(o); painters.push(this) } },
        makeCard: () => ({ show() {}, remove() {} }),
    })

    detectors.push(detector)

    return { detector, painters }
}

test('the real Trix editor is up', () => {
    assert.ok(element.editor, 'trix-editor has an editor')
    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
})

test('a check posts one line per block to the endpoint with the key, and marks the long block', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const { detector, painters } = setup({ apiKey: 'k-123' })
    const html = element.innerHTML
    const saved = document.getElementById('body').value

    await detector.check()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector.state.status, 'ok')
    assert.equal(detector.state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are a layer beside the editor: Trix's document and the hidden input are as they were.
    assert.equal(element.innerHTML, html)
    assert.equal(document.getElementById('body').value, saved)
    assert.ok(element.previousElementSibling?.classList.contains('aid-marks'))
})

test('the bar sits right under the editor', () => {
    const { detector } = setup({ request: async () => answer })

    assert.ok(element.nextElementSibling, 'a bar follows the editor')
    detector.destroy()
    assert.equal(element.nextElementSibling, null)
})

test('a proxy endpoint gets the text without a key header', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const { detector } = setup({ endpoint: '/my-proxy/ai-check' })

    await detector.check()

    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)
})

test('a 401 shows a message and leaves no marks', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    const { detector } = setup({})

    await detector.check()

    assert.equal(detector.state.status, 'idle')
    assert.equal(detector.state.notice.type, 'error')
})

test('an edit in Trix (trix-change) drops the marks and asks for a recheck', async () => {
    const { detector } = setup({ request: async () => answer })

    await detector.check()
    assert.equal(detector.state.status, 'ok')

    element.editor.loadHTML(`<div>${LONG}</div><div>second line edited</div>`)
    await tick()

    assert.equal(detector.state.status, 'stale')
    assert.equal(detector.state.result, null)
})

test('attach twice on one editor gives the same detector', () => {
    const { detector } = setup({})

    assert.equal(attach(element), detector)
})

test('autoAttach takes the editors on the page and the ones that start later', async () => {
    const stop = autoAttach({ request: async () => answer, bar: false })
    const late = document.createElement('trix-editor')

    document.forms[0].append(late)
    await tick()

    assert.equal(attach(element).state.status, 'idle')
    assert.equal(attach(late).state.status, 'idle')
    stop()
})
