import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'
import { init, makeRequest, wikitextBlocks } from '../src/index.js'

test('wikitextBlocks reads prose and leaves templates, tables, refs, comments and markup out', () => {
    const wt = [
        '{{Infobox|a=b|c={{nested}}}}',
        "'''Bold''' intro with a [[Target|piped link]], [[Plain]] and [http://x.y external label]<ref>cite</ref>.",
        '<!-- hidden -->',
        '',
        '== Heading ==',
        'Second paragraph',
        'continues here.',
        '* One item',
        '# Two item',
        '{| class="wikitable"',
        '| cell',
        '|}',
        ' preformatted line',
        '[[Category:Foo]]',
        '[[File:A.png|thumb|caption]]',
    ].join('\n')

    assert.deepEqual(wikitextBlocks(wt), [
        'Bold intro with a piped link, Plain and external label.',
        'Heading',
        'Second paragraph continues here.',
        'One item',
        'Two item',
    ])
    assert.deepEqual(wikitextBlocks('  \n\n'), [])
})

test('makeRequest posts with a csrf token and returns data; errors become DetectorError', async () => {
    const seen = []
    const api = (answer) => ({ postWithToken: async (type, params) => (seen.push([type, params]), answer) })
    const wrap = (status, body) => ({ aidetector: { status, body: JSON.stringify(body) } })

    assert.deepEqual(await makeRequest({ api: api(wrap(200, { success: true, data: { status: 'ok' } })), title: 'T' })({ text: 'a b' }), { status: 'ok' })
    assert.equal(seen[0][0], 'csrf')
    assert.equal(seen[0][1].action, 'aidetector')
    assert.equal(seen[0][1].title, 'T')
    assert.equal(seen[0][1].token, undefined, 'the token is added by mw.Api, no key anywhere')

    await assert.rejects(
        makeRequest({ api: api(wrap(402, { success: false, error: { message: 'Not enough credits for this check.' } })), title: 'T' })({ text: 'a' }),
        (e) => e.status === 402 && e.message === 'Not enough credits for this check.',
    )
    await assert.rejects(
        makeRequest({ api: { postWithToken: async () => { throw 'badtoken' } }, title: 'T' })({ text: 'a' }),
        (e) => e.status === 0,
    )
})

test('init puts the bar before the textarea once, and a check leaves the textarea alone', async () => {
    const doc = parseHTML('<html><body><form><textarea id="wpTextbox1">from textarea</textarea></form></body></html>').document
    const api = { postWithToken: async () => ({ aidetector: { status: 200, body: JSON.stringify({ success: true, data: { status: 'too_short' } }) } }) }
    const text = 'Some words in a paragraph that is long enough.'

    globalThis.document = doc
    globalThis.getComputedStyle = () => ({ color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)', position: 'relative' })
    const detector = init(doc, { api, title: 'T', getText: () => text })

    assert.ok(detector)
    assert.equal(init(doc, { api, title: 'T' }), null, 'a second init does nothing')
    assert.equal(doc.querySelector('textarea').previousElementSibling.className, 'aid-panel')
    assert.equal(doc.querySelector('.aid-text').hidden, true)

    await detector.check()

    assert.equal(doc.querySelector('.aid-text').hidden, false)
    assert.deepEqual([...doc.querySelectorAll('.aid-text p')].map((p) => p.textContent), [text])
    assert.equal(doc.querySelector('textarea').value, 'from textarea')
    detector.destroy()
})

test('extension.json grants the right to autoconfirmed only and limits user, newbie, ip and subnet', async () => {
    const { readFileSync } = await import('node:fs')
    const ext = JSON.parse(readFileSync(new URL('../AIDetector/extension.json', import.meta.url), 'utf8'))

    assert.deepEqual(ext.GroupPermissions, { autoconfirmed: { 'aidetector-use': true } })
    assert.deepEqual(ext.RateLimits.aidetector, { ip: [5, 60], subnet: [10, 60], user: [10, 60], newbie: [3, 60] })
})
