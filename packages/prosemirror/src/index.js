/**
 * AI writing check for plain ProseMirror, by AssetFeed (https://assetfeed.com/ai-content-detector).
 *
 * aiDetector(options) is a ProseMirror plugin. It sends the editor's text to the AssetFeed AI detector and marks the answer
 * next to the text: a side bar per passage (orange: likely AI, amber: unsure, green: likely human), a tint behind strong
 * passages and a card on hover. The marks are drawn in a layer beside the editable element, not in the ProseMirror document,
 * so nothing reaches your saved doc or the undo history.
 *
 *   const plugin = aiDetector({ endpoint: '/my-proxy/ai-check' })
 *   new EditorView(el, { state: EditorState.create({ schema, plugins: [plugin] }) })
 *   getAiDetector(view).check()
 *
 * The plugin takes prosemirror-state from your own bundle (peer dependency). In a <script> tag build, window.AssetFeedAiDetector
 * has aiDetector(options, { Plugin, PluginKey }), since the global build cannot import them.
 */

import { Plugin, PluginKey } from 'prosemirror-state'
import { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'
import { attachAiDetector } from './attach.js'
import { makePlugin, getAiDetector } from './plugin.js'

export { DEFAULT_ENDPOINT, attachAiDetector, getAiDetector }

/** The ProseMirror plugin. Options as in attachAiDetector. */
export const aiDetector = (options = {}) => makePlugin(Plugin, PluginKey, options)
