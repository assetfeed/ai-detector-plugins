import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findSuspicious } from '../src/hidden.js'

const hits = (text) => findSuspicious(text).map((h) => `${h.kind}:${h.codepoint}@${h.index}`)

test('clean text, tabs, newlines, the plain and the no-break space give nothing', () => {
    assert.deepEqual(findSuspicious('Plain text, with\ttabs\nand no-break spaces. Привет, мир! Ελληνικά.'), [])
})

test('format characters are hidden, with their names', () => {
    const found = findSuspicious('a​b⁠c﻿d­e‎f‮g⁦h⁢i')

    assert.deepEqual(found.map((h) => [h.codepoint, h.name]), [
        ['U+200B', 'Zero-width space'],
        ['U+2060', 'Invisible word joiner'],
        ['U+FEFF', 'Zero-width no-break space (byte order mark)'],
        ['U+00AD', 'Soft hyphen (invisible)'],
        ['U+200E', 'Text-direction mark (left-to-right)'],
        ['U+202E', 'Text-direction override (right-to-left)'],
        ['U+2066', 'Text-direction isolate (left-to-right)'],
        ['U+2062', 'Invisible multiplication sign'],
    ])
    assert.ok(found.every((h) => h.kind === 'hidden' && h.length === 1))
    assert.equal(found[0].index, 1)
})

test('spaces other than U+0020 and U+00A0 are hidden', () => {
    const found = findSuspicious('a b　c d e f g h i j')

    assert.deepEqual(found.map((h) => h.codepoint), ['U+202F', 'U+3000', 'U+2009', 'U+200A', 'U+2002', 'U+2003', 'U+1680', 'U+205F', 'U+2007'])
    assert.equal(found[0].name, 'Narrow no-break space')
    assert.equal(found[1].name, 'Full-width space (ideographic)')
    assert.equal(found[2].name, 'Thin space')
})

test('line and paragraph separators are hidden', () => {
    assert.deepEqual(findSuspicious('a b c').map((h) => h.name), ['Line separator', 'Paragraph separator'])
})

test('private use and unassigned code points are hidden, named "Hidden character"', () => {
    const found = findSuspicious('ab͸c')

    assert.deepEqual(found.map((h) => [h.codepoint, h.name]), [['U+E000', 'Hidden character'], ['U+0378', 'Hidden character']])
})

test('tag characters and the supplementary variation selectors are hidden, as one unit each', () => {
    const found = findSuspicious('a\u{e0041}\u{e007f}b\u{e0100}c\u{e01ef}')

    assert.deepEqual(found.map((h) => [h.index, h.length, h.codepoint, h.name]), [
        [1, 2, 'U+E0041', 'Invisible tag character (A)'],
        [3, 2, 'U+E007F', 'Invisible tag character (U+E007F)'],
        [6, 2, 'U+E0100', 'Variation selector (invisible)'],
        [9, 2, 'U+E01EF', 'Variation selector (invisible)'],
    ])
})

test('the ordinary variation selector of emoji is not flagged', () => {
    assert.deepEqual(findSuspicious('I ❤️ you'), [])
})

test('a joiner beside an emoji is fine, on either side', () => {
    assert.deepEqual(findSuspicious('\u{1f468}‍\u{1f469}‍\u{1f467}'), [])
    assert.deepEqual(findSuspicious('❤️‍\u{1f525}'), [])
    assert.deepEqual(findSuspicious('x‍\u{1f525}'), [])
    assert.deepEqual(findSuspicious('\u{1f525}‍x'), [])
})

test('a joiner between plain letters is hidden', () => {
    assert.deepEqual(hits('ab‍cd'), ['hidden:U+200D@2'])
})

test('joiners between two non-Latin letters or marks are fine (Indic, Arabic)', () => {
    assert.deepEqual(findSuspicious('क्‍ष'), [])
    assert.deepEqual(findSuspicious('می‌خواهم'), [])
    assert.deepEqual(findSuspicious('ന‍്'), [])
})

test('a non-joiner touching a Latin letter or a space is hidden', () => {
    assert.deepEqual(hits('a‌م'), ['hidden:U+200C@1'])
    assert.deepEqual(hits('م‌b'), ['hidden:U+200C@1'])
    assert.deepEqual(hits('م ‌م'), ['hidden:U+200C@2'])
})

test('a code point not assigned yet in the emoji blocks is fine, one elsewhere is not', () => {
    assert.deepEqual(findSuspicious('x\u{1f02c}y\u{1f02d}z'), [])
    assert.deepEqual(hits('x\u{2fe0}'), ['hidden:U+2FE0@1'])
    assert.deepEqual(hits('x\u{3fffe}'), ['hidden:U+3FFFE@1'])
})

test('Cyrillic and Greek look-alikes in a Latin word are flagged, with the script, the letter and the code point', () => {
    const found = findSuspicious('The cаt and the οwl')

    assert.deepEqual(found.map((h) => [h.kind, h.index, h.codepoint, h.name]), [
        ['homoglyph', 5, 'U+0430', 'Cyrillic letter а (U+0430), looks like Latin a'],
        ['homoglyph', 16,'U+03BF', 'Greek letter ο (U+03BF), looks like Latin o'],
    ])
})

test('every agreed look-alike is flagged, and nothing near them is', () => {
    const cyrillic = [0x430, 0x435, 0x43e, 0x440, 0x441, 0x443, 0x445, 0x456, 0x458, 0x455, 0x501, 0x4cf, 0x51b, 0x51d, 0x410, 0x412, 0x415, 0x41a, 0x41c, 0x41d, 0x41e, 0x420, 0x421, 0x422, 0x425]
    const greek = [0x3bf, 0x3b1, 0x3b5, 0x3b9, 0x3ba, 0x3bd, 0x3c1, 0x3c4, 0x3c5, 0x3c7, 0x391, 0x392, 0x395, 0x396, 0x397, 0x399, 0x39a, 0x39c, 0x39d, 0x39f, 0x3a1, 0x3a4, 0x3a5, 0x3a7]

    for (const cp of [...cyrillic, ...greek]) {
        const found = findSuspicious(`word${String.fromCodePoint(cp)}x`)

        assert.equal(found.length, 1, `U+${cp.toString(16)}`)
        assert.equal(found[0].kind, 'homoglyph')
    }

    // Letters that do not look like a Latin one stay quiet: Cyrillic б д ж, Greek β δ.
    assert.deepEqual(findSuspicious('wordб wordд wordβ wordδ'), [])
})

test('a word wholly in Cyrillic or Greek is fine, and so is a Cyrillic or Greek sentence', () => {
    assert.deepEqual(findSuspicious('привет мир Ελλάς'), [])
    assert.deepEqual(findSuspicious('Россия, ООО "Ромашка"'), [])
})

test('Latin words beside Cyrillic ones are judged one word at a time', () => {
    assert.deepEqual(findSuspicious('привет hello мир'), [])
    assert.deepEqual(hits('привет hellо'), ['homoglyph:U+043E@11'])
})

test('a hidden character inside a word does not end the word', () => {
    assert.deepEqual(hits('pay​рal'), ['hidden:U+200B@3', 'homoglyph:U+0440@4'])
})

test('digits and punctuation do not make a word Latin', () => {
    assert.deepEqual(findSuspicious('2024 оо-о 12'), [])
    assert.deepEqual(hits('abc-о'), [])
})

test('results come in text order', () => {
    const found = findSuspicious('a​b оc ')

    assert.deepEqual(found.map((h) => h.index), [1, 4, 6].filter((i) => found.some((h) => h.index === i)))
    assert.deepEqual(found.map((h) => h.index), [...found.map((h) => h.index)].sort((a, b) => a - b))
})

test('a subdivision flag (waving black flag, tag letters, cancel tag) is not hidden text; stray tags still are', () => {
    const england = '\u{1f3f4}\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'

    assert.deepEqual(findSuspicious(`flag ${england} end`), [])
    assert.equal(findSuspicious('\u{1f3f4}\u{e0067}\u{e0062}').length, 2) // no cancel tag
    assert.equal(findSuspicious(`x\u{e0067}${england}`).length, 1) // a tag before the flag
    assert.equal(findSuspicious(`${england}\u{e0067}`).length, 1) // a tag after the cancel tag
})

test('a variation selector or a skin tone before or after a joiner keeps it an emoji joiner', () => {
    assert.deepEqual(findSuspicious('\u{1f9d1}\u{1f3fd}‍\u{1f680}'), [])
    assert.deepEqual(findSuspicious('\u{1f468}\u{1f3fb}‍❤️‍\u{1f468}\u{1f3ff}'), [])
    assert.deepEqual(findSuspicious('❤️‍\u{1f525}'), [])
    assert.deepEqual(hits('a️‍b'), ['hidden:U+200D@2'])
})

test('an unassigned code point in a plane with no names still gets the plain name', () => {
    assert.deepEqual(findSuspicious('a\u{e0080}b').map((h) => [h.codepoint, h.name]), [['U+E0080', 'Hidden character']])
})
