import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'

/**
 * The check cycle over a ProseMirror view, without Milkdown's own imports so it can be tested alone.
 *
 * @param {object} view  a ProseMirror EditorView
 * @param {object} [options]
 * @param {string} [options.endpoint]  where the text is posted as { text }. Your server route adds the API key (recommended).
 * @param {string} [options.apiKey]  sent as X-Api-Token. Only for internal tools: the key is visible in the page.
 * @param {Function} [options.request]  async ({ text }) => answer: your own transport. Return the data object of the API answer.
 * @param {boolean} [options.bar]  render the bar after the editable element's parent. false for your own controls (see detector.state).
 * @param {Function} [options.onResult]  (result) => void, after each answer.
 * @param {Function} [options.onChange]  (state) => void, after every change of the state, view or notice.
 * @param {Function} [options.onNotice]  ({ message, type, link }) => void, to show messages yourself. By default they appear under the bar.
 * @param {object} [deps]  replaceable parts of the shared controller, for tests
 * @returns {{ detector: object, update: Function, destroy: Function }}  update is the plugin view's update(view, prevState)
 */
export function attachAiDetector(view, options = {}, deps = {}) {
    const root = () => view.dom ?? null
    const detector = createController({
        source: 'milkdown-ai-detector',
        options,
        root,
        blocks: () => (root() ? collectBlocks(root()) : []),
        placeBar: (el) => root()?.parentElement?.after(el),
    }, deps)

    return {
        detector,
        // The view is updated after every transaction; only a new document matters. The answer is checked against the DOM
        // text, which is drawn by this point.
        update: (current, prev) => {
            if (!prev || !prev.doc.eq(current.state.doc)) {
                detector.refresh()
            }
        },
        destroy: () => detector.destroy(),
    }
}
