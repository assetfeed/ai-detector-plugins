import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRequire } from 'node:module'
import { JSDOM } from 'jsdom'

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }

// Quill 1.3.7 (the old release, installed as "quill1") in jsdom; it needs the DOM and a few Range methods before it loads.
const dom = new JSDOM('<!doctype html><html><head></head><body><div id="editor"></div></body></html>', { pretendToBeVisual: true })

for (const key of ['window', 'document', 'navigator', 'MutationObserver', 'Node', 'Element', 'HTMLElement', 'Text', 'Range', 'getComputedStyle', 'requestAnimationFrame', 'CustomEvent', 'Event', 'KeyboardEvent', 'MouseEvent']) {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true })
}

dom.window.document.execCommand = () => false // Quill 1 calls it once at load
dom.window.document.createRange().constructor.prototype.getBoundingClientRect ??= () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 })

const Quill = createRequire(import.meta.url)('quill1')
const { register } = await import('../src/index.js')

register(Quill)

test('Quill 1.3.7: the module marks an answer and an edit drops it', async () => {
    const quill = new Quill('#editor', { theme: 'snow', modules: { aiDetector: { request: async () => answer } } })
    const m = quill.getModule('aiDetector')

    quill.setText(`${LONG}\nsecond line\n`)

    const html = quill.root.innerHTML

    await m.check()
    assert.equal(m.state.status, 'ok')
    assert.equal(m.state.percent, 62)
    assert.equal(quill.root.innerHTML, html)
    assert.ok(quill.container.nextElementSibling?.querySelector('button'))

    quill.insertText(0, 'x ', 'user')
    assert.equal(m.state.status, 'stale')
    m.destroy()
})
