import { attachAiDetector } from './attach.js'

const detectors = new WeakMap() // EditorView -> detector

/** Plugin and PluginKey are passed in so the script-tag build can use the page's own prosemirror-state. */
export const makePlugin = (Plugin, PluginKey, options = {}) => new Plugin({
    key: new PluginKey('aiDetector'),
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
})

/** The detector of a running view: { state, check, clear, setView, destroy }. Null if the plugin is not installed. */
export const getAiDetector = (view) => detectors.get(view) ?? null
