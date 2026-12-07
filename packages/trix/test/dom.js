import { JSDOM } from 'jsdom'

/** A jsdom page whose window is the global scope, so editor packages written for a browser load as they are. */
export function installDom(html = '<!doctype html><html><body></body></html>') {
    const dom = new JSDOM(html, { pretendToBeVisual: true, url: 'http://localhost/' })
    const { window } = dom

    for (const key of Object.getOwnPropertyNames(window)) {
        if (!(key in globalThis) || key === 'document') {
            try {
                globalThis[key] = window[key]
            } catch {
                Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true })
            }
        }
    }

    // jsdom has no form-associated custom element internals, which Trix 2 asks for.
    window.HTMLElement.prototype.attachInternals = function () {
        return { setFormValue() {}, setValidity() {}, labels: [], form: this.closest('form') }
    }

    globalThis.window = window
    globalThis.document = window.document
    globalThis.navigator ??= window.navigator

    return dom
}
