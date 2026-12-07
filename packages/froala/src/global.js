import { register } from './index.js'

if (window.FroalaEditor) {
    register(window.FroalaEditor)
}

window.AssetFeedAiDetector = { register }
