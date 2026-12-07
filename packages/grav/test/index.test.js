import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseHTML } from 'linkedom'
import { findEditor, init, makeRequest, markdownBlocks, taskUrl } from '../src/index.js'

test('markdownBlocks reads prose lines and leaves code, rules and markup out', () => {
    const md = [
        '# Title here',
        '',
        'First line of a paragraph',
        'continues **here** with a [link](http://x.y) and `code`.',
        '',
        '```php',
        'echo "not prose";',
        '```',
        '---',
        '- One item',
        '- Two item',
        '1. Numbered item',
        '',
        '> Quoted text',
        '',
        '![alt text](a.png)',
    ].join('\n')

    assert.deepEqual(markdownBlocks(md), [
        'Title here',
        'First line of a paragraph continues here with a link and code.',
        'One item',
        'Two item',
        'Numbered item',
        'Quoted text',
        'alt text',
    ])
    assert.deepEqual(markdownBlocks('   \n\n'), [])
})

const page = () =>
    parseHTML(`<html><body><form><div class="form-field"><textarea name="data[content]">from textarea</textarea><div class="CodeMirror"></div></div></form><p id="after">after</p></body></html>`).document

test('findEditor finds the content field and its CodeMirror, and nothing on other pages', () => {
    const doc = page()
    const cm = { getValue: () => 'x', on() {} }

    assert.equal(findEditor(doc).cm, null)
    doc.querySelector('.CodeMirror').CodeMirror = cm
    assert.equal(findEditor(doc).cm, cm)
    assert.equal(findEditor(parseHTML('<html><body><textarea name="data[title]"></textarea></body></html>').document), null)
})

test('init adds the bar under the field once; the check posts the editor text with the admin nonce and leaves the editor alone', async () => {
    const doc = page()
    const text = '# Heading\n\nSome words in a paragraph that is long enough.'
    const cm = { getValue: () => text, on() {}, setValue: () => assert.fail('editor must not be written') }
    const seen = []
    const fetchFn = async (url, init) => {
        seen.push([url, init])
        return { ok: true, status: 200, json: async () => ({ success: true, data: { status: 'too_short' } }) }
    }

    doc.querySelector('.CodeMirror').CodeMirror = cm
    globalThis.document = doc
    globalThis.getComputedStyle = () => ({ color: 'rgb(0, 0, 0)', backgroundColor: 'rgba(0, 0, 0, 0)', position: 'relative' })
    const detector = init(doc, { fetchFn, nonce: 'n0nce' })

    assert.ok(detector)
    assert.equal(init(doc, { fetchFn, nonce: 'n0nce' }), null, 'a second init does nothing')
    assert.equal(doc.querySelector('.form-field').nextElementSibling.className, 'aid-panel')
    assert.equal(doc.querySelector('.aid-text').hidden, true, 'the copy is hidden before the first check')

    await detector.check()

    assert.equal(seen.length, 1)
    assert.equal(seen[0][0], '/admin/plugins/ai-detector', 'posted to the plugins view, not the page (Flex blacklists the pages view)')
    assert.equal(seen[0][1].method, 'POST')
    assert.equal(seen[0][1].body.get('task'), 'aidetector')
    assert.equal(seen[0][1].body.get('admin-nonce'), 'n0nce')
    assert.equal(seen[0][1].body.get('text'), 'Heading\nSome words in a paragraph that is long enough.')
    assert.equal(seen[0][1].headers['X-Api-Token'], undefined, 'no key in the browser')
    assert.equal(doc.querySelector('.aid-text').hidden, false)
    assert.deepEqual([...doc.querySelectorAll('.aid-text p')].map((p) => p.textContent), ['Heading', 'Some words in a paragraph that is long enough.'])
    assert.equal(cm.getValue(), text)
    assert.equal(doc.querySelector('textarea').value, 'from textarea')
    detector.destroy()
})

test('makeRequest returns the data object, turns an error answer into a DetectorError and an unreachable server into status 0', async () => {
    const ok = async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: { status: 'ok' } }) })
    assert.deepEqual(await makeRequest({ url: '/admin/pages/a', nonce: 'n', fetchFn: ok })({ text: 'a b' }), { status: 'ok' })

    const denied = async () => ({ ok: false, status: 402, json: async () => ({ success: false, error: { message: 'Not enough credits for this check.' } }) })
    await assert.rejects(makeRequest({ url: '/x', nonce: 'n', fetchFn: denied })({ text: 'a' }), (e) => e.status === 402 && e.message === 'Not enough credits for this check.')

    const offline = async () => { throw new Error('offline') }
    await assert.rejects(makeRequest({ url: '/x', nonce: 'n', fetchFn: offline })({ text: 'a' }), (e) => e.status === 0)
})

test('taskUrl follows the admin base', () => {
    assert.equal(taskUrl('/site/admin'), '/site/admin/plugins/ai-detector')
})
