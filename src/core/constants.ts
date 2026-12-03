// === RFC 4648 Base64

/**
 * Holds the RFC 4648 §4 alphabet, index-ordered.
 */
export const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/**
 * Holds the RFC 4648 §5 url alphabet, index-ordered, with `-` and `_` at 62 and 63.
 */
export const BASE64_URL_ALPHABET =
	'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

// === RFC 4648 Base16

/**
 * Holds the RFC 4648 §8 alphabet, lowercase and index-ordered.
 */
export const HEX_ALPHABET = '0123456789abcdef'

// === The Windows-1252 high table
//
// The same written-out idiom again, and here the omissions are the coding. Bytes 0x00-0x7F and
// 0xA0-0xFF are the identity, so only the 0x80-0x9F band needs a table, and the following entries
// are the WHATWG Encoding index for windows-1252 over that band. `encodeWindows1252` reads the
// table in reverse, so this one table is the whole mapping in both directions, and the oracle
// sweep in tests/src/core/helpers.test.ts fails on any single-entry disagreement.

/**
 * Maps a Windows-1252 high-band byte to its code point, transcribed from the WHATWG Encoding
 * index for the code page.
 *
 * @remarks
 * The table covers 0x80-0x9F alone, because every other byte in the code page is the identity.
 * Bytes 0x81, 0x8D, 0x8F, 0x90, and 0x9D carry no entry: the code page leaves those slots
 * undefined, and their absence here is what makes `decodeWindows1252` refuse them. The WHATWG
 * index maps each of those slots to its own C1 control instead, so a decoder built from that index
 * admits every byte this coding refuses.
 */
export const WINDOWS_1252_HIGH: Readonly<Record<string, number>> = Object.freeze({
	0x80: 0x20ac,
	0x82: 0x201a,
	0x83: 0x0192,
	0x84: 0x201e,
	0x85: 0x2026,
	0x86: 0x2020,
	0x87: 0x2021,
	0x88: 0x02c6,
	0x89: 0x2030,
	0x8a: 0x0160,
	0x8b: 0x2039,
	0x8c: 0x0152,
	0x8e: 0x017d,
	0x91: 0x2018,
	0x92: 0x2019,
	0x93: 0x201c,
	0x94: 0x201d,
	0x95: 0x2022,
	0x96: 0x2013,
	0x97: 0x2014,
	0x98: 0x02dc,
	0x99: 0x2122,
	0x9a: 0x0161,
	0x9b: 0x203a,
	0x9c: 0x0153,
	0x9e: 0x017e,
	0x9f: 0x0178,
})

// === UTF-8

/**
 * Holds the host's strict UTF-8 decoder, which `decodeUTF8` delegates to.
 *
 * @remarks
 * `fatal` makes the decoder throw on every byte sequence RFC 3629 refuses, and `ignoreBOM` keeps a
 * leading EF BB BF as U+FEFF where the default strips it. A call without the `stream` option starts
 * from a fresh state, so a refusal leaves nothing behind for the next call.
 */
export const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
