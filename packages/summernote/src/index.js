/**
 * AI detector plugin for Summernote 0.9 (needs jQuery). It only reads the editor: the marks are drawn in a layer beside the
 * editing area, the bar sits under it, and the HTML (summernote('code')) and the undo history are never changed.
 *
 *   $('#editor').summernote({ toolbar: [['misc', ['aiDetector']]], aiDetector: { endpoint: '/my-proxy/ai-check' } })
 */

import { createController } from '@assetfeed/ai-detector-core/controller.js'
import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'

export { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'

// Lucide ScanText (ISC licence), drawn with strokes on the 24px grid.
const ICON = '<svg width="14" height="14" viewBox="0 0 24 24" style="vertical-align:-2px"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8h8"/><path d="M7 12h10"/><path d="M7 16h6"/></g></svg>'

let jq = null

/** The plugin constructor Summernote calls with its context. The controller is on `$('#editor').data('aiDetector')`. */
export function plugin(context) {
    const ui = jq.summernote.ui
    let detector = null

    context.memo('button.aiDetector', () => ui.button({
        contents: ICON,
        tooltip: 'Check for AI writing',
        click: () => detector?.check(),
    }).render())

    // An answer is for the text it was given: the first edit after it drops the marks.
    this.events = { 'summernote.change': () => detector?.refresh() }

    this.initialize = () => {
        const { editable, editingArea } = context.layoutInfo

        detector = createController({
            source: 'summernote-ai-detector',
            options: context.options.aiDetector ?? {},
            root: () => editable[0],
            blocks: () => collectBlocks(editable[0]),
            placeBar: (bar) => editingArea[0].after(bar),
        })
        context.layoutInfo.note.data('aiDetector', detector)
    }

    this.destroy = () => {
        context.layoutInfo.note.removeData('aiDetector')
        detector?.destroy()
        detector = null
    }
}

/** @param {Function} $  jQuery with Summernote loaded */
export function register($) {
    jq = $
    $.extend($.summernote.plugins, { aiDetector: plugin })
    $.summernote.options.aiDetector = {}
}
