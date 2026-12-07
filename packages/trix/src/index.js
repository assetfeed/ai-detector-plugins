/**
 * AI writing check for Trix (2.x) and Rails ActionText, by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * attach(element) sends the editor's text to the AssetFeed AI detector and marks the answer next to the text: a side bar per
 * passage (orange: likely AI, amber: unsure, green: likely human), a tint behind strong passages and a card on hover. The marks
 * are drawn in a layer beside the <trix-editor> element, not in the document, so nothing reaches the hidden input, the saved
 * HTML or Trix's undo history. The bar goes right under the editor; trix-change drops marks the text has outgrown.
 *
 *   const detector = attach(document.querySelector('trix-editor'), { endpoint: '/my-proxy/ai-check' })
 *   detector.check()
 *   detector.destroy()
 */

import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'
import { DEFAULT_ENDPOINT, createController } from '@assetfeed/ai-detector-core/controller.js'

export { DEFAULT_ENDPOINT }

const attached = new WeakMap()

// An attachment's caption (file name and size) is Trix's own text, not the author's.
const textBlocks = (element) => collectBlocks(element).filter((block) => !block.el.closest('figure'))

/**
 * @param {Element} element  a <trix-editor>
 * @param {object} [options]
 * @param {string} [options.endpoint]  where the text is posted as { text }. Your server route adds the API key (recommended).
 * @param {string} [options.apiKey]  sent as X-Api-Token. Only for internal tools: the key is visible in the page.
 * @param {Function} [options.request]  async ({ text }) => answer: your own transport. Return the data object of the API answer.
 * @param {boolean} [options.bar]  render the bar after the editor. false for your own controls (see detector.state).
 * @param {Function} [options.onResult]  (result) => void, after each answer.
 * @param {Function} [options.onChange]  (state) => void, after every change of the state, view or notice.
 * @param {Function} [options.onNotice]  ({ message, type, link }) => void, to show messages yourself. By default they appear under the bar.
 * @param {object} [deps]  replaceable parts of the shared controller, for tests
 * @returns {{ state: object, check: Function, clear: Function, setView: Function, destroy: Function }}
 */
export function attach(element, options = {}, deps = {}) {
    if (attached.has(element)) {
        return attached.get(element)
    }

    const detector = createController({
        source: 'trix-ai-detector',
        options,
        root: () => element,
        blocks: () => textBlocks(element),
        placeBar: (bar) => element.after(bar),
        exclude: 'figure',
    }, deps)
    const refresh = () => detector.refresh()

    element.addEventListener('trix-change', refresh)

    const handle = {
        ...detector,
        destroy() {
            element.removeEventListener('trix-change', refresh)
            attached.delete(element)
            detector.destroy()
        },
    }

    attached.set(element, handle)

    return handle
}

/**
 * Attaches to every <trix-editor> on the page, now and later (ActionText editors are added by Turbo too).
 * @returns {() => void} stops watching and removes the detectors it made
 */
export function autoAttach(options = {}, scope = document) {
    const made = new Set()
    const add = (element) => made.add(attach(element, options))
    const onInit = (event) => event.target.matches?.('trix-editor') && add(event.target)

    scope.querySelectorAll('trix-editor').forEach(add)
    // Trix fires trix-initialize on an element once it is ready; attach() ignores one that is already done.
    scope.addEventListener('trix-initialize', onInit)

    return () => {
        scope.removeEventListener('trix-initialize', onInit)
        made.forEach((detector) => detector.destroy())
        made.clear()
    }
}
