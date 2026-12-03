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

/**
 * Maps each code unit below 256 to its value in the RFC 4648 §4 alphabet as the character code at
 * that index: 0 to 63 for an alphabet character, and 64 for every other code unit.
 *
 * @remarks
 * A string holds the table because no caller can change a string.
 */
export const BASE64_VALUES = Array.from({ length: 256 }, (_, code) => {
	const value = BASE64_ALPHABET.indexOf(String.fromCharCode(code))
	return String.fromCharCode(value === -1 ? 64 : value)
}).join('')

/**
 * Maps each code unit below 256 to its value in the RFC 4648 §5 url alphabet as the character
 * code at that index: 0 to 63 for an alphabet character, and 64 for every other code unit.
 *
 * @remarks
 * A string holds the table because no caller can change a string.
 */
export const BASE64_URL_VALUES = Array.from({ length: 256 }, (_, code) => {
	const value = BASE64_URL_ALPHABET.indexOf(String.fromCharCode(code))
	return String.fromCharCode(value === -1 ? 64 : value)
}).join('')

// === RFC 4648 Base16

/**
 * Holds the RFC 4648 §8 alphabet, lowercase and index-ordered.
 */
export const HEX_ALPHABET = '0123456789abcdef'

// === The Windows-1252 tables
//
// Both tables omit the five undefined slots, because the omission is the refusal.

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

/**
 * Maps a Windows-1252 code point outside U+0000-U+007F and U+00A0-U+00FF to its byte, the written-out
 * inverse of {@link WINDOWS_1252_HIGH}.
 *
 * @remarks
 * The key is a code point from U+0080 to U+009F or above U+00FF, and the value is the byte the code
 * page assigns it. A code point with no entry has no byte, which is what makes `encodeWindows1252`
 * refuse it, every C1 control included. The sweep in tests/src/core/helpers.test.ts proves the table
 * the exact inverse of {@link WINDOWS_1252_HIGH}.
 */
export const WINDOWS_1252_BYTES: Readonly<Record<string, number>> = Object.freeze({
	0x0152: 0x8c,
	0x0153: 0x9c,
	0x0160: 0x8a,
	0x0161: 0x9a,
	0x0178: 0x9f,
	0x017d: 0x8e,
	0x017e: 0x9e,
	0x0192: 0x83,
	0x02c6: 0x88,
	0x02dc: 0x98,
	0x2013: 0x96,
	0x2014: 0x97,
	0x2018: 0x91,
	0x2019: 0x92,
	0x201a: 0x82,
	0x201c: 0x93,
	0x201d: 0x94,
	0x201e: 0x84,
	0x2020: 0x86,
	0x2021: 0x87,
	0x2022: 0x95,
	0x2026: 0x85,
	0x2030: 0x89,
	0x2039: 0x8b,
	0x203a: 0x9b,
	0x20ac: 0x80,
	0x2122: 0x99,
})

// === UTF-8

/**
 * Holds the host's strict UTF-8 decoder, which `decodeUTF8` delegates to and `encodeBase64`,
 * `encodeBase64URL`, and `encodeHex` hand their ASCII codes.
 *
 * @remarks
 * `fatal` makes the decoder throw on every byte sequence RFC 3629 refuses, and `ignoreBOM` keeps a
 * leading EF BB BF as U+FEFF where the default strips it. A call without the `stream` option starts
 * from a fresh state, so a refusal leaves nothing behind for the next call.
 */
export const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

/**
 * Holds the host's UTF-8 encoder, which `encodeUTF8` delegates to for a well-formed text longer than
 * {@link UTF8_ENCODE_LIMIT} code units.
 *
 * @remarks
 * `TextEncoder` writes U+FFFD for a lone surrogate, so the caller refuses ill-formed text first. Each
 * call answers a view at byte offset 0 over a buffer of exactly its length.
 */
export const UTF8_ENCODER = new TextEncoder()

/**
 * Holds the longest text, in code units, that `encodeUTF8` encodes by its own walk rather than
 * through {@link UTF8_ENCODER}.
 *
 * @remarks
 * The fresh-process probe `tmp/probes/u5/fresh.ts` read it on 2026-12-03 on Node 22.23.4, 6 rounds
 * on the sequence fill (`tmp/lane/cu5-fresh-e.journal` and `tmp/lane/cu5-fresh-e2.journal`): the
 * walk reads 1.29 times the host encoder's speed at 43 code units, beyond the spread of 0.28, and
 * within the spread at 44 to 48, 56, 64, 96, and 128.
 */
export const UTF8_ENCODE_LIMIT = 43

// === UTF-16LE

/**
 * Holds the host's strict UTF-16LE decoder, which `decodeUTF16LE` delegates to and which
 * `decodeLatin1` and `decodeWindows1252` read over the pairs they widen.
 *
 * @remarks
 * `fatal` makes the decoder throw on an unpaired surrogate, and `ignoreBOM` keeps a leading FF FE as
 * U+FEFF where the default strips it. A call without the `stream` option starts from a fresh state,
 * so a refusal leaves nothing behind for the next call.
 */
export const UTF16LE_DECODER = new TextDecoder('utf-16le', { fatal: true, ignoreBOM: true })
