/**
 * Hidden characters and look-alike letters in a text.
 *
 * The rules are the AssetFeed detector's own (its marks.py), so the plugin and the service count the same things:
 * - hidden: a character of category Cf, Co, Cn, Zl or Zp, a space separator (Zs) other than U+0020 and U+00A0, a variation
 *   selector of the supplement (U+E0100-E01EF) or a tag character (U+E0000-E007F);
 * - except a joiner (U+200D) beside an emoji, a joiner or non-joiner (U+200C, U+200D) between two non-Latin letters or marks
 *   (Indic and Arabic shaping), and a code point not assigned yet in the emoji blocks U+1F000-1FAFF (a newer emoji);
 * - homoglyph: a Cyrillic or Greek letter that looks like a Latin one, inside a word that has Latin letters. A word wholly in
 *   Cyrillic or Greek is fine.
 *
 * Positions are UTF-16 offsets into the given string, so they map straight onto DOM text nodes.
 */

import { CHARACTER_NAMES, FLAG_STRINGS, RANGE_NAMES } from './flag-strings.js'

const HIDDEN = /^[\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}\p{Zs}]$/u
const EMOJI = /^\p{Extended_Pictographic}$/u
const LETTER_OR_MARK = /^[\p{L}\p{M}]$/u
const LATIN = /^\p{Script=Latin}$/u
const WORD_CHAR = /^[\p{L}\p{M}\p{N}\p{Cf}]$/u

// Script -> letters that look like a Latin one, each followed by that Latin letter.
const PAIRS = {
    Cyrillic: ['аa', 'еe', 'оo', 'рp', 'сc', 'уy', 'хx', 'іi', 'јj', 'ѕs', 'ԁd', 'ӏl', 'ԛq', 'ԝw', 'АA', 'ВB', 'ЕE', 'КK', 'МM', 'НH', 'ОO', 'РP', 'СC', 'ТT', 'ХX'],
    Greek: ['οo', 'αa', 'εe', 'ιi', 'κk', 'νv', 'ρp', 'τt', 'υu', 'χx', 'ΑA', 'ΒB', 'ΕE', 'ΖZ', 'ΗH', 'ΙI', 'ΚK', 'ΜM', 'ΝN', 'ΟO', 'ΡP', 'ΤT', 'ΥY', 'ΧX'],
}
const LOOK_ALIKE = new Map(Object.entries(PAIRS).flatMap(([script, list]) => list.map((pair) => [pair[0], { script, latin: pair[1] }])))

const hex = (cp) => cp.toString(16).toUpperCase().padStart(4, '0')

function hiddenName(cp) {
    const key = hex(cp)

    if (CHARACTER_NAMES[key]) {
        return CHARACTER_NAMES[key]
    }

    if (cp >= 0xe0000 && cp <= 0xe007f) {
        const low = cp - 0xe0000

        return RANGE_NAMES.tag.replace('{0}', low > 0x20 && low < 0x7f ? String.fromCharCode(low) : `U+${key}`)
    }

    if ((cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef)) {
        return RANGE_NAMES.variation
    }

    return FLAG_STRINGS.hiddenTitle
}

function isHidden(ch, cp, prev, next) {
    const space = cp === 0x20 || cp === 0xa0

    if (space || !(HIDDEN.test(ch) || (cp >= 0xe0100 && cp <= 0xe01ef) || (cp >= 0xe0000 && cp <= 0xe007f))) {
        return false
    }

    // A code point that is not assigned yet in the emoji blocks is most likely a newer emoji.
    if (cp >= 0x1f000 && cp <= 0x1faff && /^\p{Cn}$/u.test(ch)) {
        return false
    }

    if (cp === 0x200d && (EMOJI.test(prev) || EMOJI.test(next))) {
        return false
    }

    if ((cp === 0x200c || cp === 0x200d) && LETTER_OR_MARK.test(prev) && LETTER_OR_MARK.test(next) && !LATIN.test(prev) && !LATIN.test(next)) {
        return false
    }

    return true
}

/**
 * @param {string} text
 * @returns {{index: number, length: number, kind: 'hidden'|'homoglyph', codepoint: string, name: string}[]}
 *   in text order; codepoint like 'U+200B'; index and length in UTF-16 units
 */
export function findSuspicious(text) {
    const chars = []

    for (let i = 0; i < text.length;) {
        const cp = text.codePointAt(i)
        const ch = String.fromCodePoint(cp)

        chars.push({ ch, cp, index: i })
        i += ch.length
    }

    const out = []

    // A subdivision flag (England, Scotland, Wales) is a waving black flag, tag letters and the cancel tag: not hidden text.
    const flagTags = new Set()

    chars.forEach(({ cp }, n) => {
        if (cp !== 0x1f3f4) {
            return
        }

        let end = n + 1

        while (chars[end] && chars[end].cp >= 0xe0020 && chars[end].cp <= 0xe007e) {
            end++
        }

        if (end > n + 1 && chars[end]?.cp === 0xe007f) {
            for (let i = n + 1; i <= end; i++) {
                flagTags.add(i)
            }
        }
    })

    // Beside a joiner, a variation selector (U+FE0F) or a skin-tone modifier (U+1F3FB-1F3FF) belongs to the emoji.
    const neighbour = (n, step) => {
        let i = n + step

        while (chars[i] && (chars[i].cp === 0xfe0f || (chars[i].cp >= 0x1f3fb && chars[i].cp <= 0x1f3ff))) {
            i += step
        }

        return chars[i]?.ch ?? ''
    }

    chars.forEach(({ ch, cp, index }, n) => {
        if (flagTags.has(n)) {
            return
        }

        const joiner = cp === 0x200d || cp === 0x200c
        const prev = joiner && cp === 0x200d && EMOJI.test(neighbour(n, -1)) ? neighbour(n, -1) : chars[n - 1]?.ch ?? ''
        const next = joiner && cp === 0x200d && EMOJI.test(neighbour(n, 1)) ? neighbour(n, 1) : chars[n + 1]?.ch ?? ''

        if (isHidden(ch, cp, prev, next)) {
            out.push({ index, length: ch.length, kind: 'hidden', codepoint: `U+${hex(cp)}`, name: hiddenName(cp) })
        }
    })

    // Words: runs of letters, marks, digits and invisible format characters (a zero width space inside a word does not end it).
    for (let n = 0; n < chars.length;) {
        if (!WORD_CHAR.test(chars[n].ch)) {
            n++
            continue
        }

        let end = n

        while (end < chars.length && WORD_CHAR.test(chars[end].ch)) {
            end++
        }

        const word = chars.slice(n, end)

        if (word.some((c) => LATIN.test(c.ch))) {
            for (const c of word) {
                const like = LOOK_ALIKE.get(c.ch)

                if (like) {
                    const code = hex(c.cp)

                    out.push({ index: c.index, length: c.ch.length, kind: 'homoglyph', codepoint: `U+${code}`, name: FLAG_STRINGS.homoglyphName.replace('{0}', like.script).replace('{1}', c.ch).replace('{2}', code).replace('{3}', like.latin) })
                }
            }
        }

        n = end
    }

    return out.sort((a, b) => a.index - b.index)
}
