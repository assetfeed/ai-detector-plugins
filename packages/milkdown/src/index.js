/**
 * AI writing check for Milkdown (7.x), by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * aiDetector(options) is a Milkdown plugin. It sends the editor's text to the AssetFeed AI detector and marks the answer next
 * to the text: a side bar per passage (orange: likely AI, amber: unsure, green: likely human), a tint behind strong passages
 * and a card on hover. The marks are drawn in a layer beside the editable element, not in the ProseMirror document, so nothing
 * reaches getMarkdown(), the listener's markdownUpdated or the undo history.
 *
 *   Editor.make().use(commonmark).use(aiDetector({ endpoint: '/my-proxy/ai-check' })).create()
 *   getAiDetector(editor).check()
 */

import { Plugin, PluginKey } from '@milkdown/kit/prose/state'
import { editorViewCtx } from '@milkdown/kit/core'
import { $prose } from '@milkdown/kit/utils'
import { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'
import { attachAiDetector } from './attach.js'

export { DEFAULT_ENDPOINT }

const key = new PluginKey('aiDetector')
const detectors = new WeakMap() // EditorView -> detector

/** The Milkdown plugin. Options as in attachAiDetector. */
export const aiDetector = (options = {}) => $prose(() => new Plugin({
    key,
    view: (view) => {
        const attached = attachAiDetector(view, options)

        detectors.set(view, attached.detector)

        return {
            update: attached.update,
            destroy() {
                detectors.delete(view)
                attached.destroy()
            },
        }
    },
}))

/** The detector of a running editor: { state, check, clear, setView, destroy }. Null until the editor view exists. */
export const getAiDetector = (editor) => {
    let found = null

    editor.action((ctx) => {
        found = detectors.get(ctx.get(editorViewCtx)) ?? null
    })

    return found
}
