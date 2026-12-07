/**
 * AI detector plugin for Jodit 4. It only reads the editor: the marks are drawn in a layer beside the editing area, the bar sits
 * in the editor box under it, and the HTML, getEditorValue() and the undo history are never changed.
 *
 *   Jodit.make('#editor', { buttons: [..., 'aiDetector'], aiDetector: { endpoint: '/my-proxy/ai-check' } })
 */

import { createController } from '@assetfeed/ai-detector-core/controller.js'
import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'

export { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'

// Lucide ScanText (ISC licence), drawn with strokes on the 24px grid.
const ICON = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8h8"/><path d="M7 12h10"/><path d="M7 16h6"/></g></svg>'

/** The plugin: a function Jodit calls for every editor it makes. The controller is on `editor.aiDetector`. */
export function plugin(editor) {
    let detector = null

    const start = () => {
        if (detector || editor.isInDestruct || !editor.editor) {
            return
        }

        detector = createController({
            source: 'jodit-ai-detector',
            options: editor.o.aiDetector ?? {},
            root: () => editor.editor,
            blocks: () => collectBlocks(editor.editor),
            // Inside the box the bar lands in a flex row or over a fixed-height workplace; under the box it always sits right.
            placeBar: (bar) => editor.container.after(bar),
        })
        editor.aiDetector = detector
        // An answer is for the text it was given: the first edit after it drops the marks.
        editor.e.on('change afterSetValue', () => detector?.refresh())
    }

    editor.e.on('afterInit', start)
    editor.e.on('beforeDestruct', () => {
        detector?.destroy()
        detector = editor.aiDetector = null
    })

    if (editor.isReady) {
        start()
    }
}

/** @param {object} Jodit  the Jodit class */
export function register(Jodit) {
    Jodit.plugins.add('aiDetector', plugin)
    Jodit.modules.Icon.set('ai-detector', ICON)
    Jodit.defaultOptions.controls.aiDetector = {
        icon: 'ai-detector',
        tooltip: 'Check for AI writing',
        exec: (editor) => editor.aiDetector?.check(),
    }
}
