/**
 * AI detector module for Quill (1.3 and 2.x). It only reads the editor: the marks are drawn in a layer beside quill.root, the bar
 * sits under the editor, and the document, its Delta and the undo history are never changed.
 *
 *   Quill.register('modules/aiDetector', AiDetector)
 *   new Quill('#editor', { modules: { aiDetector: { endpoint: '/my-proxy/ai-check' } } })
 */

import { createController } from '@assetfeed/ai-detector-core/controller.js'
import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'

export { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'

export class AiDetector {
    /** @param {object} quill  @param {object} options  endpoint, apiKey, request, bar, onResult, onChange, onNotice */
    constructor(quill, options = {}) {
        this.quill = quill
        this.detector = createController({
            source: 'quill-ai-detector',
            options,
            root: () => quill.root,
            blocks: () => collectBlocks(quill.root),
            // The editor's own container holds the text; the bar goes right under it (the toolbar of the snow theme is above).
            placeBar: (bar) => quill.container.after(bar),
        })
        this.onChange = () => this.detector.refresh()
        // An answer is for the text it was given: the first edit drops the marks. Marks are not part of the Delta, so no change of ours loops back here.
        quill.on('text-change', this.onChange)
    }

    get state() {
        return this.detector.state
    }

    check() {
        return this.detector.check()
    }

    clear() {
        this.detector.clear()
    }

    setView(view) {
        this.detector.setView(view)
    }

    destroy() {
        this.quill.off('text-change', this.onChange)
        this.detector.destroy()
    }
}

/** @param {{register: Function}} Quill  the Quill class */
export function register(Quill) {
    Quill.register('modules/aiDetector', AiDetector, true)
}
