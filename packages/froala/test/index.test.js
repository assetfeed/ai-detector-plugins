import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, test } from 'node:test'
import { installDom } from './dom.js'

installDom('<!doctype html><html><head></head><body><textarea id="e"></textarea></body></html>')

// Froala Editor 4.x itself (unlicensed: it shows its banner), run in jsdom.
const FroalaEditor = createRequire(import.meta.url)('froala-editor')
const { DEFAULT_ENDPOINT, register } = await import('../src/index.js')

const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
const painters = []
const painterFake = class {
    constructor() { this.updates = []; painters.push(this) }
    update(u) { this.updates.push(u) }
    destroy() {}
}

register(FroalaEditor, { Painter: painterFake, makeCard: () => ({ show() {}, remove() {} }) })

let editors
let realFetch

beforeEach(() => {
    editors = []
    realFetch = globalThis.fetch
    painters.length = 0
})
afterEach(() => {
    editors.forEach((e) => e.destroy())
    document.body.innerHTML = '<textarea id="e"></textarea>'
    globalThis.fetch = realFetch
})

function start(options = {}, html = `<p>${LONG}</p><p>second line</p>`) {
    return new Promise((resolve) => {
        document.getElementById('e').value = html

        const editor = new FroalaEditor('#e', { toolbarButtons: ['bold', 'aiDetector'], ...options }, () => resolve(editor))

        editors.push(editor)
    })
}

test('the plugin, its options and the toolbar button are registered', async () => {
    const editor = await start()

    assert.equal(DEFAULT_ENDPOINT, 'https://api.assetfeed.com/api/v1/ai-detector/checks')
    assert.equal(FroalaEditor.DEFAULTS.aiDetectorEndpoint, DEFAULT_ENDPOINT)
    assert.equal(typeof editor.aiDetector.check, 'function')
    assert.equal(typeof FroalaEditor.COMMANDS.aiDetector.callback, 'function')
    assert.ok(editor.$tb[0].querySelector('[data-cmd="aiDetector"]'), 'the toolbar has the button')
})

test('the aiDetector command runs a check: one line per block goes to the endpoint with the key, the long block is marked', async () => {
    const calls = []

    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const editor = await start({ aiDetectorApiKey: 'k-123' })
    const html = editor.html.get()

    // What the toolbar button runs when pressed.
    editor.commands.exec('aiDetector')
    await new Promise((resolve) => setTimeout(resolve, 20))

    assert.equal(calls.length, 1)
    assert.equal(calls[0].url, DEFAULT_ENDPOINT)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'k-123')
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: `${LONG}\nsecond line` })
    assert.equal(editor.aiDetector.state.status, 'ok')
    assert.equal(editor.aiDetector.state.percent, 62)
    assert.equal(painters.at(-1).updates.at(-1).marks.length, 1)
    // The marks are a layer beside the editing area: the content Froala saves is as it was.
    assert.equal(editor.html.get(), html)
    assert.equal(editor.el.querySelector('.aid-marks'), null)
    assert.ok(editor.el.previousElementSibling?.classList.contains('aid-marks'))
})

test('a proxy endpoint gets the text without a key header', async () => {
    let seen

    globalThis.fetch = async (url, init) => {
        seen = { url, init }

        return { ok: true, status: 200, json: async () => ({ success: true, data: answer }) }
    }

    const editor = await start({ aiDetectorEndpoint: '/my-proxy/ai-check' })

    await editor.aiDetector.check()

    assert.equal(seen.url, '/my-proxy/ai-check')
    assert.equal('X-Api-Token' in seen.init.headers, false)
})

test('a 401 shows a message and leaves no marks', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ success: false }) })

    const editor = await start()

    await editor.aiDetector.check()

    assert.equal(editor.aiDetector.state.status, 'idle')
    assert.equal(editor.aiDetector.state.notice.type, 'error')
})

test('the bar sits under the editor box and goes with the editor', async () => {
    const editor = await start({ aiDetectorRequest: async () => answer })
    const box = editor.$box[0]

    assert.ok(box.nextElementSibling, 'a bar follows the editor box')
    editor.destroy()
    editors.pop()
    assert.equal(document.querySelector('.aid-marks'), null)
})

test('an edit after an answer drops the marks (contentChanged)', async () => {
    const results = []
    const editor = await start({ aiDetectorRequest: async () => answer })

    editor.events.on('aiDetector.result', (result) => results.push(result))
    await editor.aiDetector.check()
    assert.equal(editor.aiDetector.state.status, 'ok')
    assert.equal(results.length, 1)

    editor.html.set(`<p>${LONG}</p><p>second line edited</p>`)
    editor.events.trigger('contentChanged')

    assert.equal(editor.aiDetector.state.status, 'stale')
    assert.equal(editor.aiDetector.state.result, null)
})
