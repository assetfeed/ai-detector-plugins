import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { parseHTML } from 'linkedom'
import { DEFAULT_ENDPOINT, registerAiDetector } from '../src/index.js'

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }

let page
let detectors
let realFetch

beforeEach(() => {
    page = parseHTML('<html><head></head><body><div id="host"><div id="root" contenteditable="true"></div></div></body></html>')
    globalThis.document = page.document
    globalThis.getComputedStyle = () => ({ color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)', position: 'relative' })
    detectors = []
    realFetch = globalThis.fetch
})
afterEach(() => {
    detectors.forEach((d) => d.destroy())
    globalThis.fetch = realFetch
})

/** The parts of LexicalEditor the adapter uses. Like the real one, registerRootListener calls back at once. */
function fakeEditor(lines = [LONG, 'second line']) {
    const root = page.document.getElementById('root')
    const editor = {
        root,
        updates: new Set(),
        rootListeners: new Set(),
        getRootElement: () => editor.root,
        registerUpdateListener(fn) { editor.updates.add(fn); return () => editor.updates.delete(fn) },
        registerRootListener(fn) { editor.rootListeners.add(fn); fn(editor.root, null); return () => editor.rootListeners.delete(fn) },
        setLines(next, dirty = true) {
            root.innerHTML = next.map((l) => `<p dir="ltr"><span>${l}</span></p>`).join('')
            editor.updates.forEach((fn) => fn({ dirtyElements: new Map(dirty ? [['root', true]] : []), dirtyLeaves: new Set() }))
        },
    }

    editor.setLines(lines)

    return editor
}

const painterFake = class {
    constructor() { this.updates = [] }
    update(u) { this.updates.push(u) }
    destroy() {}
}

function setup(options = {}, lines) {
    const editor = fakeEditor(lines)
    const painters = []
    const barFake = { el: page.document.createElement('div'), render(s) { this.last = s }, remove() { this.el.remove() } }
    const detector = registerAiDetector(editor, options, {
        Painter: class extends painterFake { constructor(o) { super(o); painters.push(this) } },
        makeCard: () => ({ show() {}, remove() {} }),
        makeBar: () => barFake,
    })

    detectors.push(detector)

    return { editor, detector, painters, barFake }
}

test('the default endpoint is the AssetFeed detector', () => {
    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
})

test('a check posts one line per block to the endpoint with the key, and marks the long block', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const { detector, painters, editor } = setup({ apiKey: 'k-123' })
    const html = editor.root.innerHTML

    await detector.check()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector.state.status, 'ok')
    assert.equal(detector.state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are a layer beside the editable element: the editor's own DOM is as it was.
    assert.equal(editor.root.innerHTML, html)
    assert.ok(editor.root.previousElementSibling?.classList.contains('aid-marks'))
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

test('an edit after an answer drops the marks; an update without dirty nodes does not', async () => {
    const { detector, editor } = setup({ request: async () => answer })

    await detector.check()
    editor.setLines([LONG, 'second line'], false)
    assert.equal(detector.state.status, 'ok')

    editor.setLines([LONG, 'second line edited'])
    assert.equal(detector.state.status, 'stale')
    assert.equal(detector.state.result, null)
})

test('the bar goes after the parent of the root element, also when the root comes later', () => {
    const editor = fakeEditor()
    const host = editor.root.parentElement
    const barFake = { el: page.document.createElement('div'), render() {}, remove() {} }

    editor.root = null
    const detector = registerAiDetector(editor, {}, { makeBar: () => barFake, makeCard: () => ({}) })

    detectors.push(detector)
    assert.equal(host.nextElementSibling, null)

    editor.root = page.document.getElementById('root')
    editor.rootListeners.forEach((fn) => fn(editor.root, null))
    assert.equal(host.nextElementSibling, barFake.el)
})

test('destroy removes the listeners', () => {
    const { detector, editor } = setup({ request: async () => answer })
    const before = [editor.updates.size, editor.rootListeners.size]

    detector.destroy()

    assert.deepEqual(before, [1, 1])
    assert.deepEqual([editor.updates.size, editor.rootListeners.size], [0, 0])
})
