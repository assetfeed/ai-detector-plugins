/**
 * The server side of a check. The browser posts { collection, primaryKey, text }; this checks who is asking, then forwards the
 * text to the AssetFeed API with the key from the environment. The key, and any text of an upstream error, never go back out.
 */

export const API_URL = 'https://api.assetfeed.com/api/v1/ai-detector/checks'
export const USER_AGENT = 'AI-Detector-by-AssetFeed-Directus/0.1.0'
export const MAX_CHARS = 200000
const TIMEOUT_MS = 60000
const LIMIT = 10 // checks per user per minute

const failure = (status, message) => [status, { success: false, error: { message } }]

/** https, or plain http for a local stub only. */
export function endpointAllowed(url) {
    try {
        const u = new URL(url)

        return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))
    } catch {
        return false
    }
}

/** Sends the text; resolves with [HTTP status for the browser, body in the API's shape]. Redirects are not followed. */
export async function callDetector({ text, key, endpoint = API_URL, fetchFn = fetch }) {
    if (!key) {
        return failure(500, 'Set ASSETFEED_API_KEY in the environment of the Directus server.')
    }

    if (!endpointAllowed(endpoint)) {
        return failure(500, 'ASSETFEED_API_URL must be https (http only for localhost).')
    }

    let response
    let raw = ''

    try {
        response = await fetchFn(endpoint, {
            method: 'POST',
            redirect: 'manual', // a redirect would carry the key to another host
            signal: AbortSignal.timeout(TIMEOUT_MS), // the connect step has undici's own 10 s limit
            headers: { 'X-Api-Token': key, 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': USER_AGENT },
            body: JSON.stringify({ text }),
        })
        raw = await response.text()
    } catch {
        return failure(502, 'Could not reach the AI detector.')
    }

    let body = null

    try {
        body = JSON.parse(raw)
    } catch {}

    const data = body?.data

    if (response.status >= 200 && response.status < 300 && body?.success === true && data && typeof data === 'object' && 'status' in data) {
        return [200, { success: true, data }]
    }

    switch (response.status) {
        case 401:
            return failure(502, 'AssetFeed rejected the API key.') // not 401: the Directus app would read that as an expired session
        case 402:
            return failure(402, 'Not enough credits for this check.')
        case 422:
            return failure(422, 'The text is too short to check.')
        case 429:
            return failure(429, 'Too many checks at once. Try again in a minute.')
        case 503:
            return failure(503, 'The detector is busy, try again in a minute.')
        default:
            return failure(502, 'Could not reach the AI detector.')
    }
}

/**
 * The route handler. `services.PermissionsService` answers, for the signed-in user, whether this item may be updated.
 * @returns {(req, res) => Promise<void>}
 */
export function createHandler({ PermissionsService, env, fetchFn }) {
    const origin = (() => {
        try {
            return new URL(env.PUBLIC_URL).origin
        } catch {
            return null
        }
    })()

    const hits = new Map() // shortcut: in memory per process, upstream also limits; upgrade to a shared store for several instances

    return async (req, res) => {
        const send = ([status, body]) => res.status(status).json(body)

        if (!req.accountability?.user) {
            return send(failure(401, 'Sign in to check a text.'))
        }

        // Defence in depth for cookie sessions: a browser sends Origin on cross-site POSTs.
        if (req.headers.origin && origin && req.headers.origin !== origin) {
            return send(failure(403, 'This request came from another site.'))
        }

        // Fail closed: without a usable PUBLIC_URL the Origin cannot be compared, so a cookie session is not accepted.
        if (!origin && (req.accountability.session || req.cookies?.[env.SESSION_COOKIE_NAME || 'directus_session_token'])) {
            return send(failure(403, 'Set PUBLIC_URL on the Directus server to check texts from a browser session.'))
        }

        const { collection, primaryKey, text } = req.body ?? {}

        if (typeof collection !== 'string' || !['string', 'number'].includes(typeof primaryKey) || primaryKey === '' || typeof text !== 'string') {
            return send(failure(400, 'The request is incomplete.'))
        }

        let allowed = false

        try {
            const permissions = await new PermissionsService({ accountability: req.accountability, schema: req.schema }).getItemPermissions(collection, String(primaryKey))

            allowed = permissions?.update?.access === true
        } catch {}

        if (!allowed) {
            return send(failure(403, 'You do not have permission to update this item.'))
        }

        const trimmed = text.trim()
        const now = Date.now()
        const recent = (hits.get(req.accountability.user) ?? []).filter((t) => now - t < 60000)

        if (trimmed === '') {
            return send([200, { success: true, data: { status: 'too_short' } }])
        }

        if (trimmed.length > MAX_CHARS) {
            return send(failure(413, 'The text is too long to check.'))
        }

        if (recent.length >= LIMIT) {
            hits.set(req.accountability.user, recent)

            return send(failure(429, 'Too many checks at once. Try again in a minute.'))
        }

        hits.set(req.accountability.user, [...recent, now])

        return send(await callDetector({ text: trimmed, key: String(env.ASSETFEED_API_KEY ?? '').trim(), endpoint: env.ASSETFEED_API_URL || API_URL, fetchFn }))
    }
}
