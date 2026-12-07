import { ENDPOINT, check } from './client.js'

const UPDATE = 'plugin::content-manager.explorer.update'

const LIMIT = 10 // checks per admin user per minute
const hits = new Map() // shortcut: in memory per process, upstream also limits; upgrade to a shared store for several instances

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

        const userId = ctx.state.user?.id ?? 'anonymous'
        const now = Date.now()
        const recent = (hits.get(userId) ?? []).filter((t) => now - t < 60000)

        hits.set(userId, recent)

        if (recent.length >= LIMIT) return ctx.tooManyRequests('Too many checks at once. Try again in a minute.')

        recent.push(now)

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
