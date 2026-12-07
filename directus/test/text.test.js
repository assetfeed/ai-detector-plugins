import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DOMParser } from 'linkedom'
import { collectLines, htmlLines, markdownLines } from '../src/interface/text.js'

const parse = (s) => new DOMParser().parseFromString(s, 'text/html')

test('html: one line per leaf block, markup and scripts dropped', () => {
    assert.deepEqual(htmlLines('<h2>Title</h2><p>One <b>two</b>\n three</p><ul><li>a</li><li>b</li></ul><script>x()</script>', parse), ['Title', 'One two three', 'a', 'b'])
})

test('markdown: paragraphs, markers, links and code', () => {
    const md = '# Head\n\nSome *text*\nwrapped [link](http://x).\n\n- item one\n- item two\n\n```\ncode\n```\n![img](a.png)\n'

    assert.deepEqual(markdownLines(md), ['Head', 'Some text wrapped link.', 'item one', 'item two'])
})

test('collectLines takes only text interfaces', () => {
    const fields = [
        { field: 'body', meta: { interface: 'input-rich-text-md' } },
        { field: 'slug', meta: { interface: 'input' } },
        { field: 'n', meta: { interface: 'input-multiline' } },
    ]

    assert.deepEqual(collectLines(fields, { body: 'Hi there', slug: 'x', n: 'Note' }), ['Hi there', 'Note'])
})
