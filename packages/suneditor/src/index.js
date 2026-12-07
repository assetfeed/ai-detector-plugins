/**
 * AI writing check for SunEditor (2.x), by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * createPlugin(options) returns a SunEditor command plugin named `aiDetector`. Its toolbar button sends the editor's text to the
 * AssetFeed AI detector and marks the answer next to the text: a side bar per passage (orange: likely AI, amber: unsure, green:
 * likely human), a tint behind strong passages and a card on hover. The marks are drawn in a layer beside the editing area, not
 * in the content, so nothing reaches getContents(), the saved HTML or the undo history.
 *
 *   const plugin = createPlugin({ endpoint: '/my-proxy/ai-check' })
 *   const editor = suneditor.create('editor', { plugins: [plugin], buttonList: [['bold', 'aiDetector']] })
 *   editor.core.plugins.aiDetector.detectorOf(editor.core).check()
 *
 * SunEditor calls a plugin's add() on the first press of its button, so the bar under the editor appears then.
 */

import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'
import { DEFAULT_ENDPOINT, createController } from '@assetfeed/ai-detector-core/controller.js'

export { DEFAULT_ENDPOINT }

/**
 * @param {object} [options]
 * @param {string} [options.endpoint]  where the text is posted as { text }. Your server route adds the API key (recommended).
 * @param {string} [options.apiKey]  sent as X-Api-Token. Only for internal tools: the key is visible in the page.
 * @param {Function} [options.request]  async ({ text }) => answer: your own transport. Return the data object of the API answer.
 * @param {boolean} [options.bar]  render the bar under the editor. false for your own controls (see detectorOf(core).state).
 * @param {Function} [options.onResult]  (result) => void, after each answer.
 * @param {Function} [options.onChange]  (state) => void, after every change of the state, view or notice.
 * @param {Function} [options.onNotice]  ({ message, type, link }) => void, to show messages yourself.
 * @param {object} [deps]  replaceable parts of the shared controller, for tests
 */
export function createPlugin(options = {}, deps = {}) {
    const detectors = new WeakMap() // one controller per editor core

    return {
        name: 'aiDetector',
        display: 'command',
        title: 'Check for AI writing',
        buttonClass: '',
        innerHTML: '<span class="se-icon-text">AI</span>',

        /** The controller of an editor (core is editor.core), or undefined before the button was first pressed. */
        detectorOf: (core) => detectors.get(core),

        add(core) {
            const { wysiwyg, topArea } = core.context.element
            const detector = createController({
                source: 'suneditor-ai-detector',
                options,
                root: () => wysiwyg,
                blocks: () => collectBlocks(wysiwyg),
                placeBar: (bar) => topArea.after(bar),
            }, deps)
            // setContents and typing both change the DOM; an answer is for the text it was given.
            const observer = new MutationObserver(() => detector.refresh())

            observer.observe(wysiwyg, { childList: true, characterData: true, subtree: true })
            // The bar sits outside the editor's own element, so editor.destroy() would leave it: hook the editor's destroy.
            for (const owner of [core, core.functions]) {
                const destroyEditor = owner?.destroy

                if (typeof destroyEditor === 'function') {
                    owner.destroy = function destroy(...args) {
                        observer.disconnect()
                        detector.destroy()
                        return destroyEditor.apply(this, args)
                    }
                }
            }
            detectors.set(core, detector)
        },

        /** Runs when the toolbar button is pressed; `this` is the editor core. */
        action() {
            detectors.get(this)?.check()
        },
    }
}

export default createPlugin
