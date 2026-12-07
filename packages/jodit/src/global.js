import { plugin, register } from './index.js'

// Loaded by a script tag after jodit.js: the plugin and the 'aiDetector' toolbar button are registered.
if (typeof window !== 'undefined' && window.Jodit) {
    register(window.Jodit)
}

window.AssetFeedAiDetector = { plugin, register }
