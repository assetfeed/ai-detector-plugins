import { createHandler } from './check.js'

export default {
    id: 'ai-detector',
    handler: (router, { services, env }) => {
        // POST only: a check spends credits. Directus has already signed the request in from the session cookie or a bearer token.
        router.post('/check', createHandler({ PermissionsService: services.PermissionsService, env }))
    },
}
