import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { collectLines, lexicalLines, passages } from '../src/collect.js'
import { aiDetectorPlugin, createHandler, endpointAllowed } from '../src/index.js'

const p = (...t) => ({ type: 'paragraph', children: t.map((text) => ({ type: 'text', text })) })
const state = { root: { type: 'root', children: [p('Hello ', 'world'), { type: 'list', children: [{ type: 'listitem', children: [{ type: 'text', text: 'item' }] }] }, { type: 'upload' }] } }
const words = (n) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ')
const KEY = 'ASSETFEED_API_KEY'

test('lexical lines: one per block, uploads skipped', () => {
    assert.deepEqual(lexicalLines(state), ['Hello world', 'item'])
})

test('collectLines walks groups, arrays, blocks and tabs, skips title', () => {
    const fields = [
        { name: 'title', type: 'text' },
        { name: 'body', type: 'richText' },
        { name: 'note', type: 'textarea' },
        { name: 'g', type: 'group', fields: [{ name: 'x', type: 'text' }] },
        { name: 'rows', type: 'array', fields: [{ name: 'r', type: 'text' }] },
        { name: 'bl', type: 'blocks', blocks: [{ slug: 'b', fields: [{ name: 'c', type: 'richText' }] }] },
    ]
    const data = { title: 'T', body: state, note: 'a\n\nb', g: { x: 'gx' }, rows: [{ r: 'r1' }], bl: [{ blockType: 'b', c: state }] }

    assert.deepEqual(collectLines(fields, data), ['Hello world', 'item', 'a', 'b', 'gx', 'r1', 'Hello world', 'item'])
})

test('passages lists AI and unsure windows only', () => {
    const out = passages(['one', 'two', 'three'], { windows: [{ paragraphs: [0, 1], words: 5, score: 0.9, verdict: 'AI' }, { paragraphs: [2], words: 3, score: 0.1, verdict: 'HUMAN' }] })

    assert.deepEqual(out, [{ verdict: 'ai', words: 5, score: 90, excerpt: 'one two' }])
})

test('endpoint must be https or local http', () => {
    assert.ok(endpointAllowed('https://x.test/a') && endpointAllowed('http://127.0.0.1:1/a') && endpointAllowed('http://localhost/a'))
    assert.ok(!endpointAllowed('http://example.com/a') && !endpointAllowed('ftp://localhost') && !endpointAllowed('nope'))
})

test('plugin adds the ui field and the endpoint to chosen collections only', () => {
    const out = aiDetectorPlugin({ collections: ['pages'] })({ collections: [{ slug: 'pages', fields: [] }, { slug: 'users', fields: [] }] })

    assert.equal(out.collections[0].fields[0].type, 'ui')
    assert.equal(out.collections[0].endpoints[0].method, 'post')
    assert.equal(out.collections[1].endpoints, undefined)
})

let calls
const realFetch = globalThis.fetch

beforeEach(() => {
    calls = []
    process.env[KEY] = 'secret-key'
    globalThis.fetch = async (url, init) => {
        calls.push({ url, init })
        return Response.json({ success: true, data: { status: 'ok', words: 60, ai_fraction: 0.5, windows: [], extra: 'x' } })
    }
})
afterEach(() => (globalThis.fetch = realFetch))

let uid = 100
const req = ({ user = { id: ++uid }, body = { id: 1, lines: [words(60)] }, origin, access = () => true, count } = {}) => ({
    user,
    url: 'http://localhost:8802/api/pages/ai-detector',
    headers: new Headers(origin ? { origin } : {}),
    json: async () => body,
    payload: {
        config: { serverURL: '', csrf: ['http://localhost:8802'] },
        collections: { pages: { config: { access: { update: access, create: access } } } },
        count: async () => ({ totalDocs: count ?? 0 }),
    },
})

test('refuses without login, with a foreign origin, without update access', async () => {
    const h = createHandler('pages')

    assert.equal((await h(req({ user: null }))).status, 401)
    assert.equal((await h(req({ origin: 'http://evil.test' }))).status, 403)
    assert.equal((await h(req({ body: { id: 1, lines: [words(60)] }, access: () => false }))).status, 403)
    assert.equal((await h(req({ body: { id: 1, lines: [words(60)] }, access: () => ({ author: { equals: 2 } }), count: 0 }))).status, 403)
    assert.equal(calls.length, 0)
})

test('query access passes when the document matches', async () => {
    const res = await createHandler('pages', { endpoint: 'http://127.0.0.1:9/x' })(req({ body: { id: 1, lines: [words(60)] }, access: () => ({ a: 1 }), count: 1 }))

    assert.equal(res.status, 200)
})

test('forwards the text with the key, strips unknown fields, never returns the key', async () => {
    const res = await createHandler('pages', { endpoint: 'http://127.0.0.1:9/x' })(req())
    const text = await res.text()

    assert.equal(res.status, 200)
    assert.equal(calls[0].init.headers['X-Api-Token'], 'secret-key')
    assert.equal(calls[0].init.redirect, 'manual')
    assert.equal(JSON.parse(calls[0].init.body).text, words(60))
    assert.ok(!text.includes('secret-key') && !text.includes('extra'))
})

test('short text, missing key, bad endpoint and upstream errors map to fixed strings', async () => {
    const h = createHandler('pages', { endpoint: 'http://127.0.0.1:9/x' })

    assert.equal((await h(req({ body: { id: 1, lines: ['few words'] } }))).status, 422)
    globalThis.fetch = async () => new Response('{"message":"leak secret-key"}', { status: 402 })
    const r = await h(req())

    assert.equal(r.status, 502)
    assert.ok(!(await r.text()).includes('leak'))
    assert.equal((await createHandler('pages', { endpoint: 'http://evil.test/x' })(req())).status, 500)
    delete process.env[KEY]
    assert.equal((await h(req())).status, 500)
})

test('without an id the check is refused unless custom access allows it', async () => {
    const h = createHandler('pages', { endpoint: 'http://127.0.0.1:9/x' })
    const res = await h(req({ body: { lines: [words(60)] } }))

    assert.equal(res.status, 403)
    assert.equal((await res.json()).error, 'Save the document once to check it.')
    assert.equal(calls.length, 0)
    assert.equal((await createHandler('pages', { endpoint: 'http://127.0.0.1:9/x', access: () => true })(req({ body: { lines: [words(60)] } }))).status, 200)
    assert.equal((await createHandler('pages', { access: () => false })(req())).status, 403)
})

test('custom access gets req, collection and id', async () => {
    let seen
    const h = createHandler('pages', { endpoint: 'http://127.0.0.1:9/x', access: (a) => ((seen = a), true) })

    await h(req({ body: { id: 7, lines: [words(60)] }, access: () => false }))
    assert.deepEqual([seen.collection, seen.id, !!seen.req], ['pages', 7, true])
})

test('text over 200000 characters is refused with 413', async () => {
    const res = await createHandler('pages', { access: () => true })(req({ body: { id: 1, lines: ['a '.repeat(100001)] } }))

    assert.equal(res.status, 413)
    assert.equal(calls.length, 0)
})

test('the 11th check of a user within a minute answers 429 without an upstream call', async () => {
    const h = createHandler('pages', { endpoint: 'http://127.0.0.1:9/x' })
    const user = { id: 'throttled' }

    for (let i = 0; i < 10; i++) assert.equal((await h(req({ user }))).status, 200)

    const res = await h(req({ user }))

    assert.equal(res.status, 429)
    assert.equal((await res.json()).error, 'Too many checks at once. Try again in a minute.')
    assert.equal(calls.length, 10)
    assert.equal((await h(req({ user: { id: 'other' } }))).status, 200)
})
