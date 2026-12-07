import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'
import { ajaxUrl, findEditor, init, makeRequest, wikiBlocks } from '../src/index.js'

test('wikiBlocks reads prose lines and leaves code, macros and markup out', () => {
    const src = [
        '====== Title here ======',
        '',
        'First line of a **paragraph**',
        'continues //here// with a [[wiki:page|link]], [[plain:page]], http://x.y and {{img.png}}.',
        '',
        '<code php>',
        'echo "not prose";',
        '</code>',
        '----',
        '  * One item',
        '  - Two item',
        '  indented code line',
        '> Quoted text',
        '',
        '^ Head ^ Cell head ^',
        '| one | two |',
        '~~NOTOC~~',
    ].join('\n')

    assert.deepEqual(wikiBlocks(src), [
        'Title here',
        'First line of a paragraph continues here with a link, plain:page, http://x.y and .',
        'One item',
        'Two item',
        'Quoted text',
        'Head',
        'Cell head',
        'one',
        'two',
    ])
    assert.deepEqual(wikiBlocks('   \n\n'), [])
})

const page = (readonly = '') =>
    parseHTML(`<html><body><form id="dw__editform"><input type="hidden" name="id" value="wiki:start"><input type="hidden" name="sectok" value="tok1"><textarea id="wiki__text" ${readonly}>===== Hi =====\n\nSome words in a paragraph.</textarea><button>Save</button></form></body></html>`).document

test('findEditor finds the wiki textarea, and nothing when it is read-only or absent', () => {
    assert.equal(findEditor(page()).textarea.id, 'wiki__text')
    assert.equal(findEditor(page('readonly')), null)
    assert.equal(findEditor(parseHTML('<html><body><textarea></textarea></body></html>').document), null)
})

test('init adds the bar under the textarea once; the check posts id, token and text and leaves the textarea alone', async () => {
    const doc = page()
    const seen = []
    const fetchFn = async (url, init) => {
        seen.push([url, init])
        return { ok: true, status: 200, json: async () => ({ success: true, data: { status: 'too_short' } }) }
    }

    globalThis.document = doc
    globalThis.getComputedStyle = () => ({ color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)', position: 'relative' })
    const detector = init(doc, { fetchFn, url: '/wiki/lib/exe/ajax.php' })

    assert.ok(detector)
    assert.equal(init(doc, { fetchFn }), null, 'a second init does nothing')
    assert.equal(doc.getElementById('wiki__text').nextElementSibling.className, 'aid-panel')
    assert.equal(doc.querySelector('.aid-text').hidden, true, 'the copy is hidden before the first check')

    await detector.check()

    assert.equal(seen[0][0], '/wiki/lib/exe/ajax.php')
    assert.equal(seen[0][1].method, 'POST')
    assert.equal(seen[0][1].body.get('call'), 'plugin_aidetector')
    assert.equal(seen[0][1].body.get('id'), 'wiki:start')
    assert.equal(seen[0][1].body.get('sectok'), 'tok1')
    assert.equal(seen[0][1].body.get('text'), 'Hi\nSome words in a paragraph.')
    assert.equal(seen[0][1].headers['X-Api-Token'], undefined, 'no key in the browser')
    assert.deepEqual([...doc.querySelectorAll('.aid-text p')].map((p) => p.textContent), ['Hi', 'Some words in a paragraph.'])
    assert.equal(doc.getElementById('wiki__text').value, '===== Hi =====\n\nSome words in a paragraph.')
    detector.destroy()
})

test('makeRequest returns the data object, turns an error answer into a DetectorError and an unreachable server into status 0', async () => {
    const form = page().querySelector('form')
    const ok = async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: { status: 'ok' } }) })
    assert.deepEqual(await makeRequest({ url: '/x', form, fetchFn: ok })({ text: 'a b' }), { status: 'ok' })

    const denied = async () => ({ ok: false, status: 402, json: async () => ({ success: false, error: { message: 'Not enough credits for this check.' } }) })
    await assert.rejects(makeRequest({ url: '/x', form, fetchFn: denied })({ text: 'a' }), (e) => e.status === 402 && e.message === 'Not enough credits for this check.')

    const offline = async () => { throw new Error('offline') }
    await assert.rejects(makeRequest({ url: '/x', form, fetchFn: offline })({ text: 'a' }), (e) => e.status === 0)
})

test('ajaxUrl follows DOKU_BASE', () => {
    assert.equal(ajaxUrl('/wiki/'), '/wiki/lib/exe/ajax.php')
})
