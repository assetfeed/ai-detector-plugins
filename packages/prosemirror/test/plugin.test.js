import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { JSDOM } from 'jsdom'

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }

// prosemirror-view reads the DOM globals when it is imported, so the page is set up first.
const dom = new JSDOM('<!doctype html><html><head></head><body><div id="host"><div id="mount"></div></div></body></html>', { pretendToBeVisual: true })
for (const k of ['window', 'document', 'navigator', 'getComputedStyle', 'MutationObserver', 'Node', 'Element', 'HTMLElement', 'DocumentFragment', 'Range', 'getSelection']) {
    Object.defineProperty(globalThis, k, { value: k === 'window' ? dom.window : k === 'getSelection' ? dom.window.getSelection.bind(dom.window) : dom.window[k], configurable: true, writable: true })
}
// jsdom has no layout: ProseMirror asks for client rects while scrolling and positioning.
dom.window.Range.prototype.getClientRects = () => []
dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 })

const { EditorState } = await import('prosemirror-state')
const { EditorView } = await import('prosemirror-view')
const { schema } = await import('prosemirror-schema-basic')
const { DOMParser } = await import('prosemirror-model')
const { aiDetector, getAiDetector, DEFAULT_ENDPOINT } = await import('../src/index.js')

let view
let realFetch

const docOf = (lines) => {
    const el = document.createElement('div')

    el.innerHTML = lines.map((l) => `<p>${l}</p>`).join('')

    return DOMParser.fromSchema(schema).parse(el)
}

const make = (options = {}, lines = [LONG, 'second line']) => {
    const state = EditorState.create({ doc: docOf(lines), plugins: [aiDetector(options)] })

    view = new EditorView(document.getElementById('mount'), { state })

    return view
}

beforeEach(() => { realFetch = globalThis.fetch })
afterEach(() => {
    view?.destroy()
    view = null
    document.querySelectorAll('.aid-marks, style').forEach((el) => el.remove())
    globalThis.fetch = realFetch
})

test('a check posts one line per block with the key and marks the long block', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    make({ apiKey: 'k-123' })

    const detector = getAiDetector(view)
    const html = view.dom.innerHTML
    const saved = JSON.stringify(view.state.doc.toJSON())

    await detector.check()

    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector.state.status, 'ok')
    assert.equal(detector.state.percent, 62)
    assert.ok(view.dom.previousElementSibling?.classList.contains('aid-marks'))
    // Neither the editor's DOM nor the document knows about the marks.
    assert.equal(view.dom.innerHTML, html)
    assert.equal(JSON.stringify(view.state.doc.toJSON()), saved)
})

test('a proxy endpoint gets the text without a key header', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    make({ endpoint: '/my-proxy/ai-check' })
    await getAiDetector(view).check()

    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)
})

test('a 401 shows a message and leaves no marks', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    make()
    await getAiDetector(view).check()

    assert.equal(getAiDetector(view).state.status, 'idle')
    assert.equal(getAiDetector(view).state.notice.type, 'error')
})

test('a real edit drops the marks; a transaction without a doc change does not', async () => {
    make({ request: async () => answer })

    const detector = getAiDetector(view)

    await detector.check()
    view.dispatch(view.state.tr.setMeta('x', 1))
    assert.equal(detector.state.status, 'ok')

    view.dispatch(view.state.tr.insertText('!', 2))
    assert.equal(detector.state.status, 'stale')
    assert.equal(detector.state.result, null)
})

test('the bar is placed after the parent of the editable element', () => {
    make({})

    assert.ok(view.dom.parentElement.nextElementSibling, 'bar element follows the editor host')
})

test('destroy removes the bar and the layer', async () => {
    make({ request: async () => answer })
    await getAiDetector(view).check()
    assert.ok(view.dom.previousElementSibling?.classList.contains('aid-marks'))

    const host = view.dom.parentElement
    const dom = view.dom

    view.destroy()
    view = null
    assert.equal(dom.previousElementSibling, null)
    assert.equal(host.nextElementSibling, null)
})
