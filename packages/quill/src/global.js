import { AiDetector, register } from './index.js'

// Loaded by a script tag after quill.js: the module is registered as 'aiDetector'.
if (typeof window !== 'undefined' && window.Quill) {
    register(window.Quill)
}

window.AssetFeedAiDetector = { AiDetector, register }
