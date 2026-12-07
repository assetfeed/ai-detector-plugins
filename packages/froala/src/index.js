/**
 * AI writing check for Froala Editor (4.x), by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * register(FroalaEditor) adds the `aiDetector` plugin and the `aiDetector` toolbar button. The button sends the editor's text to
 * the AssetFeed AI detector and marks the answer next to the text: a side bar per passage (orange: likely AI, amber: unsure,
 * green: likely human), a tint behind strong passages and a card on hover. The marks are drawn in a layer beside the editing
 * area, not in the content, so nothing reaches html.get(), the saved HTML or the undo stack.
 *
 *   register(FroalaEditor)
 *   new FroalaEditor('#editor', { toolbarButtons: ['bold', 'aiDetector'], aiDetectorEndpoint: '/my-proxy/ai-check' })
 *   editor.aiDetector.check()
 */

import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'
import { DEFAULT_ENDPOINT, createController } from '@assetfeed/ai-detector-core/controller.js'

export { DEFAULT_ENDPOINT }

/**
 * Adds the plugin, its options and the toolbar button to a Froala global.
 * @param {Function} FroalaEditor  the FroalaEditor constructor
 * @param {object} [deps]  replaceable parts of the shared controller, for tests
 */
export function register(FroalaEditor, deps = {}) {
    Object.assign(FroalaEditor.DEFAULTS, {
        /** Where the text is posted as { text }. Your server route adds the API key (recommended). */
        aiDetectorEndpoint: DEFAULT_ENDPOINT,
        /** Sent as X-Api-Token. Only for internal tools: the key is visible in the page. */
        aiDetectorApiKey: '',
        /** async ({ text }) => answer: your own transport. Return the data object of the API answer. */
        aiDetectorRequest: null,
        /** Show the bar under the editor. false for your own controls (see editor.aiDetector.state). */
        aiDetectorBar: true,
    })

    FroalaEditor.PLUGINS.aiDetector = function aiDetector(editor) {
        let detector = null

        function _init() {
            const opts = editor.opts

            detector = createController({
                source: 'froala-ai-detector',
                options: {
                    endpoint: opts.aiDetectorEndpoint,
                    apiKey: opts.aiDetectorApiKey,
                    request: opts.aiDetectorRequest,
                    bar: opts.aiDetectorBar,
                    onResult: (result) => editor.events.trigger('aiDetector.result', [result]),
                    onChange: (state) => editor.events.trigger('aiDetector.change', [state]),
                    // With your own controls the messages are yours too: listen to aiDetector.notice.
                    ...(opts.aiDetectorBar ? {} : { onNotice: (notice) => editor.events.trigger('aiDetector.notice', [notice]) }),
                },
                root: () => editor.el,
                blocks: () => (editor.el ? collectBlocks(editor.el) : []),
                placeBar: (bar) => (editor.$box?.[0] ?? editor.el).after(bar),
            }, deps)

            // An answer is for the text it was given: the first edit after it drops the marks.
            editor.events.on('contentChanged', () => detector.refresh())
            editor.events.on('destroy', () => {
                detector.destroy()
                detector = null
            }, true)
        }

        return {
            _init,
            check: () => detector?.check(),
            clear: () => detector?.clear(),
            setView: (view) => detector?.setView(view),
            get state() {
                return detector?.state
            },
        }
    }

    FroalaEditor.DefineIcon('aiDetector', { NAME: 'AI', template: 'text' })
    FroalaEditor.RegisterCommand('aiDetector', {
        title: 'Check for AI writing',
        undo: false,
        focus: false,
        refreshAfterCallback: false,
        plugin: 'aiDetector',
        callback() {
            this.aiDetector.check()
        },
    })
}
