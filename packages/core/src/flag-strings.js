/**
 * The words of the hidden-character and look-alike-letter marks, in one place; the site reads the same table.
 * Every entry is an English source string: the editors' own translate runs over it, like the strings of the AI bar.
 * Approved text: a change needs a new review.
 */

export const FLAG_STRINGS = {
    hiddenTitle: 'Hidden character',
    homoglyphTitle: 'Look-alike letter',
    hiddenOne: '1 hidden character',
    hiddenMany: '{0} hidden characters',
    homoglyphOne: '1 look-alike letter',
    homoglyphMany: '{0} look-alike letters',
    show: 'Show the next one',
    hiddenHint: "You can't see it in the text. Worth removing.",
    homoglyphHint: 'Looks like a Latin letter but is a different character. Worth replacing.',
    homoglyphName: '{0} letter {1} (U+{2}), looks like Latin {3}',
}

// The name of a hidden character by code point.
export const CHARACTER_NAMES = {
    '00AD': 'Soft hyphen (invisible)',
    '061C': 'Arabic text-direction mark',
    '1680': 'Ogham space',
    '180E': 'Invisible Mongolian vowel separator',
    '2000': 'Wide space (en quad)',
    '2001': 'Wide space (em quad)',
    '2002': 'Wide space (en)',
    '2003': 'Wide space (em)',
    '2004': 'Narrow space (three-per-em)',
    '2005': 'Narrow space (four-per-em)',
    '2006': 'Narrow space (six-per-em)',
    '2007': 'Number-width space (figure space)',
    '2008': 'Punctuation-width space',
    '2009': 'Thin space',
    '200A': 'Hair space',
    '200B': 'Zero-width space',
    '200C': 'Zero-width non-joiner',
    '200D': 'Zero-width joiner',
    '200E': 'Text-direction mark (left-to-right)',
    '200F': 'Text-direction mark (right-to-left)',
    '2028': 'Line separator',
    '2029': 'Paragraph separator',
    '202A': 'Text-direction control (left-to-right)',
    '202B': 'Text-direction control (right-to-left)',
    '202C': 'Text-direction control (end)',
    '202D': 'Text-direction override (left-to-right)',
    '202E': 'Text-direction override (right-to-left)',
    '202F': 'Narrow no-break space',
    '205F': 'Medium space',
    '2060': 'Invisible word joiner',
    '2061': 'Invisible function sign',
    '2062': 'Invisible multiplication sign',
    '2063': 'Invisible separator',
    '2064': 'Invisible plus sign',
    '2066': 'Text-direction isolate (left-to-right)',
    '2067': 'Text-direction isolate (right-to-left)',
    '2068': 'Text-direction isolate (automatic)',
    '2069': 'Text-direction isolate (end)',
    '3000': 'Full-width space (ideographic)',
    FEFF: 'Zero-width no-break space (byte order mark)',
}

// Tag characters ({0} is the tag's letter) and variation selectors.
export const RANGE_NAMES = {
    tag: 'Invisible tag character ({0})',
    variation: 'Variation selector (invisible)',
}
