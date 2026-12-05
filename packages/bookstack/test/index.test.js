import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'
import { makeRequest, pageBlocks } from '../src/index.js'

test('pageBlocks leaves the page title out', () => {
    const { document } = parseHTML(`<html><body><div class="page-content"><div><h1 id="bkmrk-page-title">Title</h1><p>First paragraph.</p><ul><li>One</li></ul></div></div></body></html>`)
    const blocks = pageBlocks(document.querySelector('.page-content'))

    assert.deepEqual(blocks.map((b) => b.text), ['First paragraph.', 'One'])
})

test('makeRequest posts the text with the CSRF token and returns the data object', async () => {
    const seen = []
    const fetchFn = async (url, init) => {
        seen.push([url, init])
        return { ok: true, status: 200, json: async () => ({ success: true, data: { status: 'ok' } }) }
    }
    const data = await makeRequest({ endpoint: '/assetfeed-ai-detector/7', token: 'tok', fetchFn })({ text: 'a b' })

    assert.deepEqual(data, { status: 'ok' })
    assert.equal(seen[0][0], '/assetfeed-ai-detector/7')
    assert.equal(seen[0][1].headers['X-CSRF-TOKEN'], 'tok')
    assert.equal(seen[0][1].body, '{"text":"a b"}')
    assert.equal(seen[0][1].headers['X-Api-Token'], undefined)
})

test('makeRequest turns an error answer into a DetectorError with the status and message', async () => {
    const fetchFn = async () => ({ ok: false, status: 402, json: async () => ({ success: false, error: { message: 'Not enough credits for this check.' } }) })

    await assert.rejects(makeRequest({ endpoint: '/x', token: '', fetchFn })({ text: 'a' }), (e) => e.status === 402 && e.message === 'Not enough credits for this check.')
})

test('makeRequest reports an unreachable server as status 0', async () => {
    const fetchFn = async () => { throw new Error('offline') }

    await assert.rejects(makeRequest({ endpoint: '/x', token: '', fetchFn })({ text: 'a' }), (e) => e.status === 0)
})
