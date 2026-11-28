import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseHTML } from 'linkedom'
import { countFlags, scanFlags } from '../src/flags.js'

const root = (html) => parseHTML(`<html><body><div id="r">${html}</div></body></html>`).document.getElementById('r')

test('flags sit on the text node and offset they are in, one per character', () => {
    const el = root('<p>one​two</p><p>pay <b>pа</b>l </p>')
    const flags = scanFlags(el)

    assert.deepEqual(flags.map((f) => [f.kind, f.codepoint, f.node.data, f.offset]), [
        ['hidden', 'U+200B', 'one​two', 3],
        ['homoglyph', 'U+0430', 'pа', 1],
        ['hidden', 'U+202F', 'l ', 1],
    ])
    assert.deepEqual(countFlags(flags), { hidden: 2, homoglyph: 1 })
})

test('a word split by inline formatting is one word; a <br> and a nested block end it', () => {
    assert.equal(scanFlags(root('<p>c<b>а</b>t</p>')).length, 1)
    assert.equal(scanFlags(root('<p>а<br>cat</p>')).length, 0)
    assert.equal(scanFlags(root('<ul><li>cat<ul><li>а</li></ul></li></ul>')).length, 0)
})

test('the caret containers of editors are not the author\'s text', () => {
    const el = root('<p>a<span data-mce-bogus="1">﻿</span>b</p><div data-slate-zero-width="n">﻿</div><p>⁠⁠⁠⁠⁠⁠⁠x</p>')

    assert.equal(scanFlags(el).length, 0)
})

test('an excluded element is skipped', () => {
    assert.equal(scanFlags(root('<p>a​b</p><div class="appender">a​b</div>'), { exclude: '.appender' }).length, 1)
})

test('a lone U+FEFF in an otherwise empty block is the block editor\'s caret, not text', () => {
    assert.equal(scanFlags(root('<p>﻿</p>')).length, 0)
    assert.equal(scanFlags(root('<p>a﻿</p>')).length, 1)
})
