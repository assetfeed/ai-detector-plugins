/**
 * AI detector for Decap CMS: a preview template that shows the entry as the preview pane draws it, with the AI bar under it and
 * the marks beside the text. It only reads the preview; the entry's fields and the saved file are never changed.
 */

import { createController } from '@assetfeed/ai-detector-core/controller.js'
import { collectBlocks } from '@assetfeed/ai-detector-core/marks.js'

/**
 * @param {{h: Function, createClass: Function}} react  Decap's globals `h` (React.createElement) and `createClass`
 * @param {object} options
 * @param {string} [options.field]  the field whose preview is checked, 'body' by default
 * @param {Function} [options.preview]  your existing preview component: it is drawn as it is, and its text is checked
 * @param {string} [options.endpoint]  the API or, better, a route on your server that adds the key
 * @param {string} [options.apiKey]  sent as X-Api-Token; only for an admin that is not public
 */
export function createPreview({ h, createClass }, { field = 'body', preview = null, ...options } = {}) {
    return createClass({
        render() {
            const { entry, widgetFor } = this.props
            const content = preview
                ? h(preview, this.props)
                : h('div', null, h('h1', null, entry.getIn(['data', 'title'])), widgetFor(field))

            return h('div', null, h('div', { ref: (el) => (this.root = el) }, content), h('div', { ref: (el) => (this.slot = el) }))
        },

        componentDidMount() {
            this.detector = createController({
                source: 'decap-ai-detector',
                options,
                root: () => this.root,
                blocks: () => (this.root ? collectBlocks(this.root) : []),
                placeBar: (bar) => this.slot?.append(bar),
            })
        },

        // The entry changed: the answer is checked against the text the preview shows now.
        componentDidUpdate() {
            this.detector?.refresh()
        },

        componentWillUnmount() {
            this.detector?.destroy()
            this.detector = null
        },
    })
}

/**
 * @param {object} CMS  window.CMS
 * @param {object} options  as createPreview, plus `collections`: the names of the collections (or files of a file collection) to add it to
 */
export function register(CMS, { collections = [], ...options } = {}) {
    const Preview = createPreview({ h: CMS.h ?? globalThis.h, createClass: CMS.createClass ?? globalThis.createClass }, options)

    for (const name of collections) {
        CMS.registerPreviewTemplate(name, Preview)
    }

    return Preview
}
