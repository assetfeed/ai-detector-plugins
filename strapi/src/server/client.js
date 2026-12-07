import http from 'node:http'
import https from 'node:https'

export const ENDPOINT = 'https://api.assetfeed.com/api/v1/ai-detector/checks'
export const USER_AGENT = 'AI-Detector-by-AssetFeed-Strapi/0.1.0'
export const MAX_CHARS = 200000

/** https anywhere, plain http only for this machine (the key travels in a header). */
export function isSafeEndpoint(url) {
    try {
        const u = new URL(url)

        return u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname))
    } catch {
        return false
    }
}

/** One POST, no redirects followed, 10 s without a socket answer, 60 s in total. Resolves [status, body]; status 0 when not reached. */
export function send(url, headers, body) {
    return new Promise((resolve) => {
        const lib = new URL(url).protocol === 'https:' ? https : http
        const req = lib.request(url, { method: 'POST', headers, timeout: 10000 }, (res) => {
            const chunks = []
            let size = 0

            res.on('data', (c) => {
                size += c.length
                size > 1e6 ? req.destroy() : chunks.push(c)
            })
            res.on('end', () => resolve([res.statusCode, Buffer.concat(chunks).toString('utf8')]))
        })
        const total = setTimeout(() => req.destroy(), 60000)

        req.on('timeout', () => req.destroy())
        req.on('error', () => resolve([0, '']))
        req.on('close', () => clearTimeout(total))
        req.end(body)
    })
}

const fail = (status, message) => [status, { error: { message } }]

/** @returns {Promise<[number, object]>} the HTTP status to answer with and the body; upstream error text is never passed on. */
export async function check({ text, key, endpoint = ENDPOINT, send: transport = send }) {
    text = String(text ?? '').trim()

    if (text === '') {
        return [200, { data: { status: 'too_short' } }]
    }

    if (text.length > MAX_CHARS) {
        return fail(413, 'The text is too long to check.')
    }

    if (!key) {
        return fail(400, 'Set ASSETFEED_API_KEY on the Strapi server (or the apiKey option of the ai-detector plugin).')
    }

    if (!isSafeEndpoint(endpoint)) {
        return fail(500, 'The detector endpoint must be https.')
    }

    const [status, raw] = await transport(
        endpoint,
        { 'X-Api-Token': key, 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': USER_AGENT },
        JSON.stringify({ text }),
    )
    let body = null

    try {
        body = JSON.parse(raw)
    } catch {}

    const data = body?.data

    if (status >= 200 && status < 300 && body?.success === true && data && typeof data.status === 'string') {
        return [200, { data }]
    }

    // 401 is answered as 502: the admin's own client signs a user out on a 401.
    if (status === 401) return fail(502, 'AssetFeed rejected the API key.')
    if (status === 402) return fail(402, 'Not enough credits for this check.')
    if (status === 422) return [200, { data: { status: 'too_short' } }]
    if (status === 429) return fail(429, 'Too many checks at once. Try again in a minute.')
    if (status === 503) return fail(503, 'The detector is busy, try again in a minute.')

    return fail(502, 'Could not reach the AI detector.')
}
