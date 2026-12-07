/**
 * Payload plugin: adds a "Check for AI writing" box to the edit view of the chosen collections and a POST endpoint behind it.
 * The endpoint checks the login and the update access of the user, then sends the text to the detector with the key from
 * ASSETFEED_API_KEY. The key never reaches the browser.
 */

export const API_URL = 'https://api.assetfeed.com/api/v1/ai-detector/checks'
export const MIN_WORDS = 50
export const MAX_WORDS = 30000
const MAX_LINES = 20000
const USER_AGENT = 'AI-Detector-by-AssetFeed-Payload/0.1.0'

// Fixed strings only: an upstream message or an exception text could carry headers.
const STATUS_TEXT = {
    401: 'AssetFeed rejected the API key.',
    402: 'Not enough AssetFeed credits.',
    422: 'The text is too short to check.',
    429: 'AssetFeed rate limit reached. Try again in a minute.',
    503: 'The detector is busy. Try again in a minute.',
}

const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

/** https only, plain http for the machine itself (a stub in tests). */
export function endpointAllowed(url) {
    try {
        const u = new URL(url)

        return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))
    } catch {
        return false
    }
}

/** A request that carries an Origin must come from this site or a csrf origin; Payload checks the same for the cookie. */
function originAllowed(req) {
    const origin = req.headers.get('origin')

    if (!origin) return true

    const own = [new URL(req.url).origin, req.payload.config.serverURL, ...(req.payload.config.csrf ?? [])]

    return own.includes(origin)
}

/** Can this user edit this document (or create one, without an id)? Uses the collection's own access function. */
async function canEdit(req, slug, id) {
    const config = req.payload.collections[slug].config
    const rule = id ? config.access.update : config.access.create
    const result = await rule({ req, id: id || undefined, data: undefined })

    if (!result) return false
    if (result === true || !id) return true

    // A query (for example "only my own documents"): the document must match it.
    const { totalDocs } = await req.payload.count({ collection: slug, where: { and: [{ id: { equals: id } }, result] }, overrideAccess: true })

    return totalDocs > 0
}

export function createHandler(slug, options = {}) {
    return async (req) => {
        if (!req.user) return json(401, { error: 'Log in to check text.' })
        if (!originAllowed(req)) return json(403, { error: 'This request is not allowed.' })

        let body

        try {
            body = await req.json()
        } catch {
            return json(400, { error: 'The request body is not valid JSON.' })
        }

        const id = body?.id === undefined || body?.id === null || body?.id === '' ? undefined : body.id

        if (id !== undefined && typeof id !== 'string' && typeof id !== 'number') return json(400, { error: 'Invalid document id.' })
        if (!(await canEdit(req, slug, id))) return json(403, { error: 'You are not allowed to edit this document.' })

        const lines = body?.lines

        if (!Array.isArray(lines) || lines.length > MAX_LINES || lines.some((l) => typeof l !== 'string')) {
            return json(400, { error: 'Send the text as a list of lines.' })
        }

        const text = lines.join('\n')
        const words = text.split(/\s+/).filter(Boolean).length

        if (words < MIN_WORDS) return json(422, { error: `The document has ${words} words of text. The detector needs at least ${MIN_WORDS}.` })
        if (words > MAX_WORDS) return json(422, { error: `The document has ${words} words of text. The detector accepts up to ${MAX_WORDS}.` })

        const key = (process.env.ASSETFEED_API_KEY ?? '').trim()

        if (!key) return json(500, { error: 'ASSETFEED_API_KEY is not set on the server.' })

        const url = options.endpoint || process.env.ASSETFEED_API_ENDPOINT || API_URL

        if (!endpointAllowed(url)) return json(500, { error: 'The detector endpoint must be https (http only for localhost).' })

        let response

        try {
            // shortcut: fetch has no separate connect timeout, so the 60 s covers both; upgrade with an undici Agent if needed.
            response = await fetch(url, {
                method: 'POST',
                redirect: 'manual', // a redirect would carry the key
                signal: AbortSignal.timeout(60000),
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Api-Token': key, 'User-Agent': USER_AGENT },
                body: JSON.stringify({ text }),
            })
        } catch {
            return json(502, { error: 'Could not reach the AssetFeed API.' })
        }

        if (!response.ok) {
            return json(502, { error: STATUS_TEXT[response.status] ?? `AssetFeed API error (${response.status}).`, upstream: response.status })
        }

        const data = (await response.json().catch(() => null))?.data

        if (!data || typeof data !== 'object') return json(502, { error: 'The AssetFeed API answered without a result.' })
        if (data.status === 'too_short') return json(422, { error: `The detector needs at least ${MIN_WORDS} words.` })
        if (data.status === 'unsupported_language') return json(422, { error: 'The detector supports English text only.' })
        if (data.status !== 'ok') return json(502, { error: 'The detector could not score this text.' })

        const { status, words: n, ai_fraction, unsure_fraction, verdict, windows } = data

        return json(200, { data: { status, words: n, ai_fraction, unsure_fraction, verdict, windows } })
    }
}

/**
 * @param {{ collections: string[], endpoint?: string }} options  collection slugs; endpoint only for tests (https, or http on localhost)
 */
export const aiDetectorPlugin = (options) => (config) => {
    const slugs = options?.collections ?? []

    return {
        ...config,
        collections: (config.collections ?? []).map((c) => {
            if (!slugs.includes(c.slug)) return c

            return {
                ...c,
                fields: [
                    ...c.fields,
                    {
                        name: 'aiDetector',
                        type: 'ui',
                        admin: { position: 'sidebar', components: { Field: 'payload-plugin-ai-detector/client#AiDetectorField' } },
                    },
                ],
                endpoints: [...(c.endpoints || []), { path: '/ai-detector', method: 'post', handler: createHandler(c.slug, options) }],
            }
        }),
    }
}
