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

/** The parts of BlockNoteEditor the adapter uses, with the DOM BlockNote 0.5x draws for each block. */
function fakeEditor(lines = [LONG, 'second line']) {
    const root = page.document.getElementById('root')
    const editor = {
        dom: root,
        changes: new Set(),
        mounts: new Set(),
        get domElement() { return editor.dom ?? undefined },
        onChange(fn) { editor.changes.add(fn); return () => editor.changes.delete(fn) },
        onMount(fn) { editor.mounts.add(fn); return () => editor.mounts.delete(fn) },
        setLines(next, notify = true) {
            root.innerHTML = '<div class="bn-block-group">' + next.map((l) => `<div class="bn-block-outer"><div class="bn-block"><div class="bn-block-content"><p class="bn-inline-content">${l}</p></div></div></div>`).join('') + '</div>'
            if (notify) editor.changes.forEach((fn) => fn(editor, { getChanges: () => [] }))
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
    const html = editor.dom.innerHTML

    await detector.check()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector.state.status, 'ok')
    assert.equal(detector.state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are a layer beside the editable element: the editor's own DOM is as it was.
    assert.equal(editor.dom.innerHTML, html)
    assert.ok(editor.dom.previousElementSibling?.classList.contains('aid-marks'))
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

test('an edit after an answer drops the marks; the same text redrawn keeps them', async () => {
    const { detector, editor } = setup({ request: async () => answer })

    await detector.check()
    editor.setLines([LONG, 'second line'])
    assert.equal(detector.state.status, 'ok')

    editor.setLines([LONG, 'second line edited'])
    assert.equal(detector.state.status, 'stale')
    assert.equal(detector.state.result, null)
})

test('the bar goes after the parent of the editable element, also when the editor is mounted later', () => {
    const editor = fakeEditor()
    const host = editor.dom.parentElement
    const barFake = { el: page.document.createElement('div'), render() {}, remove() {} }

    editor.dom = null
    const detector = registerAiDetector(editor, {}, { makeBar: () => barFake, makeCard: () => ({}) })

    detectors.push(detector)
    assert.equal(host.nextElementSibling, null)

    editor.dom = page.document.getElementById('root')
    editor.mounts.forEach((fn) => fn({ editor }))
    assert.equal(host.nextElementSibling, barFake.el)
})

test('destroy removes the listeners', () => {
    const { detector, editor } = setup({ request: async () => answer })
    const before = [editor.changes.size, editor.mounts.size]

    detector.destroy()

    assert.deepEqual(before, [1, 1])
    assert.deepEqual([editor.changes.size, editor.mounts.size], [0, 0])
})
