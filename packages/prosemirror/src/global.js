import { DEFAULT_ENDPOINT } from '@assetfeed/ai-detector-core/controller.js'
import { attachAiDetector } from './attach.js'
import { makePlugin, getAiDetector } from './plugin.js'

// window.AssetFeedAiDetector. pm is { Plugin, PluginKey } from the page's prosemirror-state, e.g. your own bundle's exports.
window.AssetFeedAiDetector = {
    DEFAULT_ENDPOINT,
    aiDetector: (options, pm) => makePlugin(pm.Plugin, pm.PluginKey, options),
    attachAiDetector,
    getAiDetector,
}
