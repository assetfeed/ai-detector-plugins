import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import { installDom } from './dom.js'

const dom = installDom('<!doctype html><html><head></head><body><textarea id="e"></textarea></body></html>')

// jsdom has no layout, and CodeMirror renders no lines into a box it measures as empty: give the elements a size
// (500 wide, 300 tall, 20 per line) so it renders its lines. Positions are not real, which is why they are not checked here.
const { HTMLElement, Range } = dom.window
const size = (name, get) => Object.defineProperty(HTMLElement.prototype, name, { get, configurable: true })

size('offsetWidth', () => 500)
size('clientWidth', () => 500)
size('clientHeight', () => 300)
size('offsetHeight', function () { return this.classList.contains('CodeMirror-line-like') ? 1000 : 20 })
Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
Range.prototype.getClientRects = () => []
document.elementFromPoint = () => null

// EasyMDE 2.x itself, with the CodeMirror 5 it depends on, run in jsdom.
const EasyMDE = createRequire(import.meta.url)('easymde')
const { DEFAULT_ENDPOINT, attach, button, paragraphs } = await import('../src/index.js')

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
const painters = []
const painterFake = class {
    constructor() { this.updates = []; painters.push(this) }
    update(u) { this.updates.push(u) }
    destroy() {}
}
const fakes = { Painter: painterFake, makeCard: () => ({ show() {}, remove() {} }) }
const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms))

let editors
let realFetch

beforeEach(() => {
    editors = []
    realFetch = globalThis.fetch
    painters.length = 0
})
afterEach(() => {
    editors.forEach((e) => e.aiDetector?.destroy())
    document.body.innerHTML = '<textarea id="e"></textarea>'
    globalThis.fetch = realFetch
})

function start(initialValue = `${LONG}\ncontinued here\n\nsecond paragraph`, options = {}, deps = fakes) {
    const easymde = new EasyMDE({ element: document.getElementById('e'), initialValue, status: true, autoRefresh: false, toolbar: ['bold', button(options)] })

    editors.push(easymde)
    attach(easymde, options, deps)

    return easymde
}

test('paragraphs: lines of a paragraph are joined, blank lines split, code fences are skipped', () => {
    const lines = ['First line', 'still first', '', '```js', 'const a = 1', '', 'const b = 2', '```', 'After code', '~~~', 'tilde', '~~~', '---', 'Last']

    assert.deepEqual(paragraphs(lines), [
        { first: 0, last: 1, text: 'First line still first' },
        { first: 8, last: 8, text: 'After code' },
        { first: 13, last: 13, text: 'Last' },
    ])
})

test('paragraphs: a heading and each list item are lines of their own, markers are dropped', () => {
    const lines = ['# Title', 'Intro text', '- one', '  more of one', '* two', '1. three', '', '> quoted', '> more', '', '#### Deep ####x']

    assert.deepEqual(paragraphs(lines), [
        { first: 0, last: 0, text: 'Title' },
        { first: 1, last: 1, text: 'Intro text' },
        { first: 2, last: 3, text: 'one more of one' },
        { first: 4, last: 4, text: 'two' },
        { first: 5, last: 5, text: 'three' },
        { first: 7, last: 8, text: 'quoted more' },
        { first: 10, last: 10, text: 'Deep ####x' },
    ])
    // A longer fence is closed only by a fence at least as long; an unclosed one runs to the end.
    assert.deepEqual(paragraphs(['````', '```', 'x', '````', 'y', '```', 'z']), [{ first: 4, last: 4, text: 'y' }])
})

test('the toolbar has the button and the bar sits under the editor', () => {
    const easymde = start()
    const container = easymde.codemirror.getWrapperElement().parentNode

    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
    assert.ok(container.querySelector('button.ai-detector'), 'the toolbar has the button')
    assert.equal(typeof easymde.aiDetector.check, 'function')
    assert.equal(attach(easymde), easymde.aiDetector, 'a second attach returns the same detector')
    assert.ok(easymde.gui.statusbar.nextElementSibling, 'a bar follows the status bar')
})

test('the toolbar button runs a check: one line per paragraph goes to the endpoint with the key, the long one is marked', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const easymde = start(undefined, { apiKey: 'k-123' })
    const value = easymde.value()

    container(easymde).querySelector('button.ai-detector').click()
    await wait()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG} continued here\nsecond paragraph` })
    assert.equal(easymde.aiDetector.state.status, 'ok')
    assert.equal(easymde.aiDetector.state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are drawn against a rendered line of the paragraph, in a layer beside the editor: the Markdown is as it was.
    assert.ok(painters.at(-1).updates.at(-1).marks[0].el.classList.contains('CodeMirror-line'))
    assert.equal(easymde.value(), value)
    assert.equal(easymde.codemirror.getWrapperElement().querySelector('.aid-marks'), null)
    assert.ok(easymde.codemirror.getWrapperElement().previousElementSibling?.classList.contains('aid-marks'))
})

test('a proxy endpoint gets the text without a key header; a 401 shows a message', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    await start(undefined, { endpoint: '/my-proxy/ai-check' }).aiDetector.check()

    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)

    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    const other = start()

    await other.aiDetector.check()
    assert.equal(other.aiDetector.state.status, 'idle')
    assert.equal(other.aiDetector.state.notice.type, 'error')
})

test('an edit after an answer drops the marks; scrolling or a refresh with the same text keeps them', async () => {
    const results = []
    const easymde = start(undefined, { request: async () => answer, onResult: (r) => results.push(r) })

    await easymde.aiDetector.check()
    assert.equal(easymde.aiDetector.state.status, 'ok')
    assert.equal(results.length, 1)

    easymde.codemirror.refresh()
    easymde.codemirror.getScrollerElement().dispatchEvent(new window.Event('scroll'))
    await wait()
    assert.equal(easymde.aiDetector.state.status, 'ok')

    easymde.codemirror.replaceRange(' edited', { line: 3, ch: 6 })

    assert.equal(easymde.aiDetector.state.status, 'stale')
    assert.equal(easymde.aiDetector.state.result, null)
})

test('a paragraph with no rendered line has no mark but is still sent', async () => {
    const easymde = start(undefined, { request: async () => answer })

    // Same text, no line elements on screen (as when the paragraph is scrolled out of the rendered range).
    easymde.codemirror.display.view = []
    await easymde.aiDetector.check()

    assert.equal(easymde.aiDetector.state.status, 'ok')
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 0)
})

test('destroy and toTextArea remove the layer and the bar and unhook the events', async () => {
    const easymde = start(undefined, { request: async () => answer })
    const cm = easymde.codemirror

    await easymde.aiDetector.check()
    assert.ok(document.querySelector('.aid-marks'))
    easymde.toTextArea()
    editors.pop()

    assert.equal(document.querySelector('.aid-marks'), null)
    assert.equal(document.querySelector('.aid-bar'), null)
    assert.equal(easymde.aiDetector, undefined)
    cm.replaceRange('x', { line: 0, ch: 0 }) // no listener is left to throw
})

const container = (easymde) => easymde.codemirror.getWrapperElement().parentNode
