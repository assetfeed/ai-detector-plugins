import { AiDetectorPanel } from './panel.js'

export default {
    register(app) {
        app.registerPlugin({ id: 'ai-detector', name: 'ai-detector' })
    },
    bootstrap(app) {
        app.getPlugin('content-manager').apis.addEditViewSidePanel([AiDetectorPanel])
    },
}
