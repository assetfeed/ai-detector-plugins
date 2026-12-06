import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { parseHTML } from 'linkedom'
import { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'
import { attachAiDetector } from '../src/attach.js'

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

const painterFake = class {
    constructor() { this.updates = [] }
    update(u) { this.updates.push(u) }
    destroy() {}
}

/** A ProseMirror view reduced to what the adapter uses: dom, and a document that can say if it equals another. */
function fakeView(lines = [LONG, 'second line']) {
    const view = {
        dom: page.document.getElementById('root'),
        state: null,
        setLines(next) {
            const prev = view.state
            const doc = { lines: next, eq: (other) => other.lines.join('\n') === next.join('\n') }

            view.dom.innerHTML = next.map((l) => `<p>${l}</p>`).join('')
            view.state = { doc }
            // ProseMirror calls the plugin view's update(view, prevState) after drawing.
            view.plugin?.update(view, prev)
        },
    }

    view.setLines(lines)

    return view
}

function setup(options = {}, lines) {
    const view = fakeView(lines)
    const painters = []
    const barFake = { el: page.document.createElement('div'), render(s) { this.last = s }, remove() { this.el.remove() } }
    const attached = attachAiDetector(view, options, {
        Painter: class extends painterFake { constructor(o) { super(o); painters.push(this) } },
        makeCard: () => ({ show() {}, remove() {} }),
        makeBar: () => barFake,
    })

    view.plugin = attached
    detectors.push(attached)

    return { view, detector: attached.detector, painters, barFake, attached }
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

    const { detector, painters, view } = setup({ apiKey: 'k-123' })
    const html = view.dom.innerHTML

    await detector.check()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector.state.status, 'ok')
    assert.equal(detector.state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are a layer beside the editable element: the view's own DOM is as it was.
    assert.equal(view.dom.innerHTML, html)
    assert.ok(view.dom.previousElementSibling?.classList.contains('aid-marks'))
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

test('an edit after an answer drops the marks; the same document does not', async () => {
    const { detector, view } = setup({ request: async () => answer })

    await detector.check()
    view.setLines([LONG, 'second line'])
    assert.equal(detector.state.status, 'ok')

    view.setLines([LONG, 'second line edited'])
    assert.equal(detector.state.status, 'stale')
    assert.equal(detector.state.result, null)
})

test('the bar goes after the parent of the editable element', () => {
    const { view, barFake } = setup({})

    assert.equal(view.dom.parentElement.nextElementSibling, barFake.el)
})

test('destroy removes the bar and the layer', async () => {
    const { attached, view, barFake } = setup({ request: async () => answer })

    await attached.detector.check()
    assert.ok(view.dom.previousElementSibling?.classList.contains('aid-marks'))

    attached.destroy()
    assert.equal(view.dom.previousElementSibling, null)
    assert.equal(barFake.el.parentElement, null)
})
