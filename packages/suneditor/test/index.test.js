import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import { installDom } from './dom.js'

installDom('<!doctype html><html><head></head><body><textarea id="e"></textarea></body></html>')

// SunEditor 2.x itself, run in jsdom.
createRequire(import.meta.url)('suneditor/dist/suneditor.min.js') // the UMD build sets window.SUNEDITOR
const suneditor = window.SUNEDITOR
const { DEFAULT_ENDPOINT, createPlugin } = await import('../src/index.js')

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
const painters = []
const painterFake = class {
    constructor() { this.updates = []; painters.push(this) }
    update(u) { this.updates.push(u) }
    destroy() {}
}
const deps = { Painter: painterFake, makeCard: () => ({ show() {}, remove() {} }) }

// The very first create() in a fresh jsdom page throws inside SunEditor (_propertiesInit); one throwaway call gets past it.
try { suneditor.create('e', {}) } catch {}
document.body.innerHTML = '<textarea id="e"></textarea>'

let editors
let realFetch

beforeEach(() => {
    editors = []
    realFetch = globalThis.fetch
    painters.length = 0
})
afterEach(() => {
    editors.forEach((e) => { try { e.destroy() } catch {} })
    document.body.innerHTML = '<textarea id="e"></textarea>'
    globalThis.fetch = realFetch
})

const tick = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms))

function start(options = {}, html = `<p>${LONG}</p><p>second line</p>`) {
    const plugin = createPlugin(options, deps)
    const editor = suneditor.create('e', { plugins: [plugin], buttonList: [['bold', 'aiDetector']], value: html })

    editors.push(editor)
    // What a press on the toolbar button does: SunEditor adds the plugin on the first press, then runs its action.
    const press = () => editor.core.callPlugin('aiDetector', editor.core.plugins.aiDetector.action.bind(editor.core))

    return { editor, plugin, press, detector: () => plugin.detectorOf(editor.core) }
}

test('the plugin makes a toolbar button named aiDetector', () => {
    const { editor, plugin } = start()

    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
    assert.equal(plugin.name, 'aiDetector')
    assert.equal(plugin.display, 'command')
    assert.ok(editor.core.context.element.toolbar.querySelector('[data-command="aiDetector"]'), 'the toolbar has the button')
})

test('the button runs a check: one line per block goes to the endpoint with the key, the long block is marked', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const { editor, press, detector } = start({ apiKey: 'k-123' })
    const html = editor.getContents()

    press()
    await tick()

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(detector().state.status, 'ok')
    assert.equal(detector().state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are a layer beside the editing area: the content SunEditor saves is as it was.
    assert.equal(editor.getContents(), html)
    assert.equal(editor.core.context.element.wysiwyg.querySelector('.aid-marks'), null)
    assert.ok(editor.core.context.element.wysiwyg.previousElementSibling?.classList.contains('aid-marks'))
})

test('a proxy endpoint gets the text without a key header', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const { press } = start({ endpoint: '/my-proxy/ai-check' })

    press()
    await tick()

    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)
})

test('a 401 shows a message and leaves no marks', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    const { press, detector } = start()

    press()
    await tick()

    assert.equal(detector().state.status, 'idle')
    assert.equal(detector().state.notice.type, 'error')
})

test('an edit after an answer drops the marks, and destroying the editor removes the bar', async () => {
    const results = []
    const { editor, press, detector } = start({ request: async () => answer, onResult: (r) => results.push(r) })

    press()
    await tick()
    assert.equal(detector().state.status, 'ok')
    assert.equal(results.length, 1)
    const bar = editor.core.context.element.topArea.nextElementSibling

    assert.ok(bar, 'a bar follows the editor')

    editor.setContents(`<p>${LONG}</p><p>second line edited</p>`)
    await tick()

    assert.equal(detector().state.status, 'stale')
    assert.equal(detector().state.result, null)

    editor.destroy()
    editors.pop()
    assert.equal(document.querySelector('.aid-marks'), null)
    assert.equal(bar.isConnected, false)
})
