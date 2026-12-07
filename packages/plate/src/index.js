/**
 * AI writing check for Plate (platejs 52 and later), by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * AiDetectorPlugin sends the editor's text to the AssetFeed AI detector and marks the answer next to the text: a side bar per
 * passage (orange: likely AI, amber: unsure, green: likely human), a tint behind strong passages and a card on hover. The
 * marks are drawn in a layer beside the editable element, not in the Slate value, so nothing reaches editor.children, the
 * serialised output or the undo history.
 *
 *   const editor = usePlateEditor({ plugins: [AiDetectorPlugin.configure({ options: { endpoint: '/my-proxy/ai-check' } })] })
 *   getAiDetector(editor).check()
 */

import { createElement, useEffect } from 'react'
import { createPlatePlugin, useEditorPlugin } from 'platejs/react'
import { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'
import { attachAiDetector } from './attach.js'

export { DEFAULT_ENDPOINT, attachAiDetector }

const detectors = new WeakMap() // editor -> detector

/** The detector of a mounted editor: { state, check, clear, setView, destroy }. Null until the editor is on the page. */
export const getAiDetector = (editor) => detectors.get(editor) ?? null

// Rendered after the editable element, so the element is in the page when the effect runs.
function Mount() {
    const { editor, getOptions } = useEditorPlugin(AiDetectorPlugin)

    useEffect(() => {
        const detector = attachAiDetector(editor, getOptions())

        detectors.set(editor, detector)

        return () => {
            detectors.delete(editor)
            detector.destroy()
        }
    }, [editor])

    return null
}

/** Options (set with AiDetectorPlugin.configure({ options: { ... } })): see attachAiDetector. */
export const AiDetectorPlugin = createPlatePlugin({
    key: 'aiDetector',
    options: {
        endpoint: DEFAULT_ENDPOINT,
        apiKey: '',
        request: null,
        bar: true,
        onResult: null,
        onChange: null,
        onNotice: null,
    },
    render: { afterEditable: () => createElement(Mount) },
})
