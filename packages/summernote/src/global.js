import { plugin, register } from './index.js'

// Loaded by a script tag after jQuery and Summernote: the 'aiDetector' plugin and toolbar button are registered.
if (typeof window !== 'undefined' && window.jQuery?.summernote) {
    register(window.jQuery)
}

window.AssetFeedAiDetector = { plugin, register }
