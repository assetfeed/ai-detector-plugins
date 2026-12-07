import { ENDPOINT, check } from './client.js'

const UPDATE = 'plugin::content-manager.explorer.update'

const controller = ({ strapi }) => ({
    async check(ctx) {
        const { uid, text } = ctx.request.body ?? {}
        const model = typeof uid === 'string' ? strapi.contentTypes[uid] : null

        if (!model || uid.startsWith('admin::') || typeof text !== 'string') {
            return ctx.badRequest('Unknown content type or missing text.')
        }

        // The same RBAC check the Content Manager makes before it saves an entry of this type.
        const can = strapi.plugin('content-manager').service('permission-checker').create({ userAbility: ctx.state.userAbility, model: uid })

        if (can.cannot.update()) {
            return ctx.forbidden(`Missing ${UPDATE} for ${uid}.`)
        }

        const cfg = (name) => strapi.config.get(`plugin::ai-detector.${name}`)
        const [status, body] = await check({ text, key: cfg('apiKey') || process.env.ASSETFEED_API_KEY || '', endpoint: cfg('endpoint') || ENDPOINT })

        ctx.status = status
        ctx.body = body
    },
})

export default {
    config: { default: { apiKey: '', endpoint: ENDPOINT } },
    controllers: { check: controller },
    routes: {
        admin: {
            type: 'admin',
            routes: [
                {
                    method: 'POST',
                    path: '/check',
                    handler: 'check.check',
                    config: { policies: ['admin::isAuthenticatedAdmin'] },
                },
            ],
        },
    },
}
