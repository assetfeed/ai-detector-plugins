import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, isSafeEndpoint } from '../src/server/client.js'
import { blockLines, collectLines, markdownLines } from '../src/admin/text.js'

const ok = { success: true, data: { status: 'ok', ai_fraction: 0.1, windows: [] } }
const reply = (status, body) => async () => [status, typeof body === 'string' ? body : JSON.stringify(body)]

test('markdownLines keeps prose lines only', () => {
    assert.deepEqual(markdownLines('# Title\n\nSome **bold** [link](http://x.y)\ntext.\n\n```\ncode\n```\n- one\n- two'), ['Title', 'Some bold link text.', 'one', 'two'])
})

test('blockLines reads blocks, lists and skips code', () => {
    const blocks = [
        { type: 'heading', children: [{ type: 'text', text: 'Head' }] },
        { type: 'paragraph', children: [{ type: 'text', text: 'A ' }, { type: 'link', url: 'x', children: [{ type: 'text', text: 'link' }] }] },
        { type: 'list', children: [{ type: 'list-item', children: [{ type: 'text', text: 'one' }] }] },
        { type: 'code', children: [{ type: 'text', text: 'x = 1' }] },
    ]
    assert.deepEqual(blockLines(blocks), ['Head', 'A link', 'one'])
})

test('collectLines walks fields, components and dynamic zones, not titles', () => {
    const components = { 'shared.quote': { attributes: { body: { type: 'text' } } } }
    const attrs = {
        title: { type: 'string' },
        body: { type: 'richtext' },
        extra: { type: 'component', component: 'shared.quote', repeatable: true },
        zone: { type: 'dynamiczone' },
    }
    const values = { title: 'No', body: 'Hello there.', extra: [{ body: 'One\nTwo' }], zone: [{ __component: 'shared.quote', body: 'Zed' }] }
    assert.deepEqual(collectLines(values, attrs, components), ['Hello there.', 'One', 'Two', 'Zed'])
})

test('endpoint: https, or http on this machine only', () => {
    assert.ok(isSafeEndpoint('https://api.assetfeed.com/x'))
    assert.ok(isSafeEndpoint('http://127.0.0.1:8811/x'))
    assert.ok(isSafeEndpoint('http://localhost/x'))
    assert.ok(!isSafeEndpoint('http://example.com/x'))
    assert.ok(!isSafeEndpoint('ftp://localhost/x'))
})

test('check sends the key and text, returns data', async () => {
    let seen
    const send = async (url, headers, body) => ((seen = { url, headers, body }), [200, JSON.stringify(ok)])
    const [status, body] = await check({ text: ' hi there ', key: 'k', send })
    assert.equal(status, 200)
    assert.equal(body.data.status, 'ok')
    assert.equal(seen.headers['X-Api-Token'], 'k')
    assert.equal(seen.headers['User-Agent'], 'AI-Detector-by-AssetFeed-Strapi/0.1.0')
    assert.deepEqual(JSON.parse(seen.body), { text: 'hi there' })
})

test('check maps errors to fixed strings and never leaks upstream text', async () => {
    const run = (status, body) => check({ text: 'x', key: 'secret', send: reply(status, body) })
    assert.equal((await run(401, { error: { message: 'key secret bad' } }))[0], 502)
    assert.equal((await run(402, {}))[0], 402)
    assert.deepEqual((await run(422, {}))[1], { data: { status: 'too_short' } })
    assert.equal((await run(429, {}))[0], 429)
    assert.equal((await run(503, {}))[0], 503)
    const [s, b] = await run(500, { error: { message: 'leak secret' } })
    assert.equal(s, 502)
    assert.ok(!JSON.stringify(b).includes('secret'))
    assert.equal((await run(200, 'not json'))[0], 502)
})

test('check guards: empty, no key, bad endpoint, too long', async () => {
    const never = async () => assert.fail('no request expected')
    assert.deepEqual((await check({ text: '  ', key: 'k', send: never }))[1], { data: { status: 'too_short' } })
    assert.equal((await check({ text: 'x', key: '', send: never }))[0], 400)
    assert.equal((await check({ text: 'x', key: 'k', endpoint: 'http://example.com', send: never }))[0], 500)
    assert.equal((await check({ text: 'x'.repeat(200001), key: 'k', send: never }))[0], 413)
})

test('the controller allows 10 checks a minute per admin and answers 429 after that, without an upstream call', async () => {
    const { default: plugin } = await import('../src/server/index.js')
    const strapi = {
        contentTypes: { 'api::a.a': {} },
        config: { get: () => '' },
        plugin: () => ({ service: () => ({ create: () => ({ cannot: { update: () => false } }) }) }),
    }
    const run = (id) => {
        const ctx = {
            request: { body: { uid: 'api::a.a', text: 'x' } },
            state: { user: { id }, userAbility: {} },
            badRequest: () => 400,
            forbidden: () => 403,
            tooManyRequests: (message) => ((ctx.status = 429), (ctx.body = message)),
        }
        return plugin.controllers.check({ strapi }).check(ctx).then(() => ctx)
    }

    for (let i = 0; i < 10; i++) assert.notEqual((await run(1)).status, 429)

    const limited = await run(1)

    assert.equal(limited.status, 429)
    assert.equal(limited.body, 'Too many checks at once. Try again in a minute.')
    assert.notEqual((await run(2)).status, 429)
})
