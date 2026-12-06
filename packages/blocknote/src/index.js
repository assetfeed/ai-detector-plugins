/**
 * AI writing check for BlockNote, by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * registerAiDetector(editor) sends the editor's text to the AssetFeed AI detector and marks the answer next to the text: a
 * side bar per passage (orange: likely AI, amber: unsure, green: likely human), a tint behind strong passages and a card on
 * hover. The marks are drawn in a layer beside the editable element, not in the document, so nothing reaches editor.document,
 * the exported HTML or Markdown, or the undo history.
 *
 *   const detector = registerAiDetector(editor, { endpoint: '/my-proxy/ai-check' })
 *   detector.check()
 *   detector.destroy()
 */

import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'
import { DEFAULT_ENDPOINT, createController } from '@assetfeed/ai-detector-core/controller.js'

export { DEFAULT_ENDPOINT }

/**
 * @param {object} editor  a BlockNoteEditor (vanilla or from useCreateBlockNote)
 * @param {object} [options]
 * @param {string} [options.endpoint]  where the text is posted as { text }. Your server route adds the API key (recommended).
 * @param {string} [options.apiKey]  sent as X-Api-Token. Only for internal tools: the key is visible in the page.
 * @param {Function} [options.request]  async ({ text }) => answer: your own transport. Return the data object of the API answer.
 * @param {boolean} [options.bar]  render the bar after the editable element's parent. false for your own controls (see detector.state).
 * @param {Function} [options.onResult]  (result) => void, after each answer.
 * @param {Function} [options.onChange]  (state) => void, after every change of the state, view or notice.
 * @param {Function} [options.onNotice]  ({ message, type, link }) => void, to show messages yourself. By default they appear under the bar.
 * @param {object} [deps]  replaceable parts of the shared controller, for tests
 * @returns {{ state: object, check: Function, clear: Function, setView: Function, destroy: Function }}
 */
export function registerAiDetector(editor, options = {}, deps = {}) {
    // undefined until the editor is mounted, and again after it is unmounted.
    const root = () => editor.domElement ?? null
    let bar = null

    const placeBar = () => {
        const host = root()?.parentElement

        if (bar && host && host.nextElementSibling !== bar) {
            host.after(bar)
        }
    }

    const detector = createController({
        source: 'blocknote-ai-detector',
        options,
        root,
        blocks: () => (root() ? collectBlocks(root()) : []),
        placeBar: (el) => {
            bar = el
            placeBar()
        },
    }, deps)

    const stops = [
        editor.onChange(() => detector.refresh()),
        editor.onMount(() => {
            placeBar()
            detector.refresh()
        }),
    ]

    // The editor may be mounted already.
    placeBar()

    return {
        ...detector,
        destroy() {
            stops.forEach((stop) => stop?.())
            detector.destroy()
        },
    }
}
