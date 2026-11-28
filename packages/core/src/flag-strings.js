/**
 * The words of the hidden-character and look-alike-letter marks, in one place.
 * Every entry is an English source string: the editors' own translate runs over it, like the strings of the AI bar.
 */

// DRAFT copy, pending SEO review
export const FLAG_STRINGS = {
    hiddenTitle: 'Hidden character',
    homoglyphTitle: 'Look-alike letter',
    hiddenOne: '1 hidden character',
    hiddenMany: '{0} hidden characters',
    homoglyphOne: '1 look-alike letter',
    homoglyphMany: '{0} look-alike letters',
    show: 'Show the next one in the text',
    // The name of a look-alike letter: script, the letter, its code point.
    homoglyphName: '{0} {1} (U+{2}) in a Latin word',
}

// DRAFT copy, pending SEO review
export const CHARACTER_NAMES = {
    '00AD': 'Soft hyphen',
    '061C': 'Arabic letter mark',
    '1680': 'Ogham space mark',
    '180E': 'Mongolian vowel separator',
    '2000': 'En quad',
    '2001': 'Em quad',
    '2002': 'En space',
    '2003': 'Em space',
    '2004': 'Three-per-em space',
    '2005': 'Four-per-em space',
    '2006': 'Six-per-em space',
    '2007': 'Figure space',
    '2008': 'Punctuation space',
    '2009': 'Thin space',
    '200A': 'Hair space',
    '200B': 'Zero width space',
    '200C': 'Zero width non-joiner',
    '200D': 'Zero width joiner',
    '200E': 'Left-to-right mark',
    '200F': 'Right-to-left mark',
    '2028': 'Line separator',
    '2029': 'Paragraph separator',
    '202A': 'Left-to-right embedding',
    '202B': 'Right-to-left embedding',
    '202C': 'Pop directional formatting',
    '202D': 'Left-to-right override',
    '202E': 'Right-to-left override',
    '202F': 'Narrow no-break space',
    '205F': 'Medium mathematical space',
    '2060': 'Word joiner',
    '2061': 'Function application',
    '2062': 'Invisible times',
    '2063': 'Invisible separator',
    '2064': 'Invisible plus',
    '2066': 'Left-to-right isolate',
    '2067': 'Right-to-left isolate',
    '2068': 'First strong isolate',
    '2069': 'Pop directional isolate',
    '3000': 'Ideographic space',
    FEFF: 'Zero width no-break space (BOM)',
}

// DRAFT copy, pending SEO review
export const RANGE_NAMES = {
    tag: 'Tag character',
    variation: 'Variation selector',
}
