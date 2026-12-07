import assert from 'node:assert/strict'
import { test } from 'node:test'
import { callDetector, createHandler, endpointAllowed } from '../src/endpoint/check.js'

const OK = { success: true, data: { status: 'ok', ai_fraction: 0.1 } }
const reply = (status, body, extra = {}) => async () => ({ status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), ...extra })

class Perms {
    static allow = true
    getItemPermissions = async () => ({ update: { access: Perms.allow } })
}

function run(req, { fetchFn = reply(200, OK), env = { ASSETFEED_API_KEY: 'k', PUBLIC_URL: 'http://cms.test' } } = {}) {
    const out = {}
    const res = { status: (s) => ((out.status = s), res), json: (b) => ((out.body = b), res) }

    return createHandler({ PermissionsService: Perms, env, fetchFn })({ headers: {}, accountability: { user: 'u1' }, body: { collection: 'a', primaryKey: 1, text: 'hello world' }, ...req }, res).then(() => out)
}

test('endpointAllowed: https, or http on localhost only', () => {
    assert.equal(endpointAllowed('https://api.assetfeed.com/x'), true)
    assert.equal(endpointAllowed('http://127.0.0.1:8813/x'), true)
    assert.equal(endpointAllowed('http://example.com/x'), false)
    assert.equal(endpointAllowed('nonsense'), false)
})

test('a signed-out request is refused with 401 and nothing is sent', async () => {
    let called = false
    const out = await run({ accountability: { user: null } }, { fetchFn: async () => ((called = true), reply(200, OK)()) })

    assert.equal(out.status, 401)
    assert.equal(called, false)
})

test('a user without update permission gets 403 and nothing is sent', async () => {
    Perms.allow = false
    let called = false
    const out = await run({}, { fetchFn: async () => ((called = true), reply(200, OK)()) })

    Perms.allow = true
    assert.equal(out.status, 403)
    assert.equal(called, false)
})

test('a request from another origin is refused', async () => {
    assert.equal((await run({ headers: { origin: 'http://evil.test' } })).status, 403)
    assert.equal((await run({ headers: { origin: 'http://cms.test' } })).status, 200)
})

test('an incomplete body is a 400', async () => {
    assert.equal((await run({ body: { collection: 'a', text: 'x' } })).status, 400)
})

test('the key goes upstream in a header, redirects are not followed, the answer carries no key', async () => {
    let seen
    const out = await run({}, { fetchFn: async (url, init) => ((seen = { url, init }), reply(200, OK)()) })

    assert.equal(seen.init.headers['X-Api-Token'], 'k')
    assert.equal(seen.init.redirect, 'manual')
    assert.equal(JSON.parse(seen.init.body).text, 'hello world')
    assert.match(seen.init.headers['User-Agent'], /^AI-Detector-by-AssetFeed-Directus\//)
    assert.deepEqual(out.body, OK)
    assert.ok(!JSON.stringify(out).includes('"k"'))
})

test('upstream errors map to fixed strings; a 401 is not passed on as 401', async () => {
    for (const [status, want] of [[401, 502], [402, 402], [422, 422], [429, 429], [503, 503], [500, 502], [302, 502]]) {
        const [got, body] = await callDetector({ text: 't', key: 'secret-key', fetchFn: reply(status, { message: 'secret-key leaked' }) })

        assert.equal(got, want)
        assert.ok(!JSON.stringify(body).includes('secret-key'))
    }
})

test('a network error gives a fixed message, not the exception text', async () => {
    const [status, body] = await callDetector({ text: 't', key: 'k', fetchFn: async () => { throw new Error('boom k') } })

    assert.equal(status, 502)
    assert.equal(body.error.message, 'Could not reach the AI detector.')
})

test('a missing key or a plain-http endpoint is refused before any request', async () => {
    assert.equal((await callDetector({ text: 't', key: '' }))[0], 500)
    assert.equal((await callDetector({ text: 't', key: 'k', endpoint: 'http://example.com' }))[0], 500)
})
