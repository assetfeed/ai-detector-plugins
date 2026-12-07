import { JSDOM } from 'jsdom'

// Slate and React read the DOM globals when imported, so the page is set up first (import this file before them).
export const dom = new JSDOM('<!doctype html><html><head></head><body><div id="app"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })

// Every DOM class and a few functions; Node keeps its own fetch, timers and structuredClone.
const skip = new Set(['window', 'self', 'top', 'parent', 'frames', 'globalThis', 'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'fetch', 'queueMicrotask', 'structuredClone', 'performance', 'crypto', 'AbortController', 'AbortSignal', 'EventTarget', 'Event', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder', 'Blob', 'File', 'FormData', 'Headers', 'Request', 'Response', 'atob', 'btoa'])

for (const k of Object.getOwnPropertyNames(dom.window)) {
    if (/^[A-Z]/.test(k) && !skip.has(k) && !(k in globalThis)) {
        Object.defineProperty(globalThis, k, { get: () => dom.window[k], configurable: true })
    }
}

Object.assign(globalThis, { window: dom.window, document: dom.window.document, requestAnimationFrame: dom.window.requestAnimationFrame.bind(dom.window), cancelAnimationFrame: dom.window.cancelAnimationFrame.bind(dom.window), getComputedStyle: dom.window.getComputedStyle.bind(dom.window) })
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
Object.defineProperty(globalThis, 'getSelection', { value: dom.window.getSelection.bind(dom.window), configurable: true, writable: true })
globalThis.IS_REACT_ACT_ENVIRONMENT = true
dom.window.Range.prototype.getClientRects = () => []
dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 })

export const LONG = 'one two three four five six seven eight nine ten eleven twelve thirteen'
export const answer = { status: 'ok', verdict: 'AI', ai_fraction: 0.62, windows: [{ verdict: 'AI', score: 0.9, words: 13, paragraphs: [0] }] }
export const value = (lines = [LONG, 'second line']) => lines.map((text) => ({ type: 'p', children: [{ text }] }))
