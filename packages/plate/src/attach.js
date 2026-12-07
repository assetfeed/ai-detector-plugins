import { ReactEditor } from 'slate-react'
import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'
import { createController } from '@assetfeed/ai-detector-core/controller.js'

/**
 * The check cycle over a Slate React editor (Plate editors are Slate React editors). Call it once the editable element is in the
 * page, for example in a useEffect after the first render.
 *
 * @param {object} editor  a Slate editor made with withReact (a Plate editor is one)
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
export function attachAiDetector(editor, options = {}, deps = {}) {
    const root = () => {
        try {
            return ReactEditor.toDOMNode(editor, editor)
        } catch {
            return null // not mounted (yet)
        }
    }
    const detector = createController({
        source: 'plate-ai-detector',
        options,
        root,
        blocks: () => (root() ? collectBlocks(root()) : []),
        placeBar: (el) => root()?.parentElement?.after(el),
    }, deps)
    const el = root()
    // React draws the text after onChange, so the answer is checked against the DOM when it has really changed.
    const Observer = el?.ownerDocument.defaultView?.MutationObserver ?? globalThis.MutationObserver
    const observer = el && Observer ? new Observer(() => detector.refresh()) : null

    observer?.observe(el, { childList: true, characterData: true, subtree: true })

    return {
        ...detector,
        destroy() {
            observer?.disconnect()
            detector.destroy()
        },
    }
}
