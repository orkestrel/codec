import {
	BASE64_ALPHABET,
	BASE64_URL_ALPHABET,
	HEX_ALPHABET,
	UTF8_DECODER,
	WINDOWS_1252_HIGH,
} from './constants.js'

// === The RFC 4648 codings
//
// Each face walks its own grammar over code units and carries its own classification, because a
// shared helper here would reach the barrel. Every walk refuses a code unit outside its alphabet,
// those above 0x7F included, before it reads another. The §4 walk refuses a length off the group
// boundary, padding anywhere but the end, and a non-zero unused trailing bit; the §5 walk takes no
// padding and refuses a length of 4k + 1; the §8 walk refuses an odd length and an uppercase digit.

/**
 * Encodes a byte sequence as standard padded Base64, in the RFC 4648 §4 alphabet (`+`, `/`) with
 * `=` padding. That spelling is the canonical form and the only form {@link decodeBase64} accepts.
 * Total: encoding cannot fail.
 *
 * @param bytes - The bytes to encode.
 * @returns The canonical padded Base64 text.
 *
 * @example Encode and decode a byte sequence
 * ```ts
 * import { decodeBase64, encodeBase64 } from '@orkestrel/codec'
 *
 * encodeBase64(new Uint8Array([104, 105])) // 'aGk='
 * decodeBase64('aGk=') // Uint8Array [104, 105]
 * encodeBase64(new Uint8Array([])) // ''
 * decodeBase64('') // Uint8Array []
 * ```
 */
export function encodeBase64(bytes: Uint8Array): string {
	const alphabet = BASE64_ALPHABET
	const rest = bytes.length % 3
	const whole = bytes.length - rest
	const codes = new Uint8Array(Math.ceil(bytes.length / 3) * 4)
	let cursor = 0
	for (let index = 0; index < whole; index += 3) {
		const value =
			((bytes[index] ?? 0) << 16) | ((bytes[index + 1] ?? 0) << 8) | (bytes[index + 2] ?? 0)
		codes[cursor] = alphabet.charCodeAt(value >> 18)
		codes[cursor + 1] = alphabet.charCodeAt((value >> 12) & 0x3f)
		codes[cursor + 2] = alphabet.charCodeAt((value >> 6) & 0x3f)
		codes[cursor + 3] = alphabet.charCodeAt(value & 0x3f)
		cursor += 4
	}
	if (rest > 0) {
		const value = ((bytes[whole] ?? 0) << 16) | (rest === 2 ? (bytes[whole + 1] ?? 0) << 8 : 0)
		codes[cursor] = alphabet.charCodeAt(value >> 18)
		codes[cursor + 1] = alphabet.charCodeAt((value >> 12) & 0x3f)
		codes[cursor + 2] = rest === 2 ? alphabet.charCodeAt((value >> 6) & 0x3f) : 0x3d
		codes[cursor + 3] = 0x3d
	}
	return UTF8_DECODER.decode(codes)
}

/**
 * Decodes canonical standard Base64 text into its bytes, reading back exactly what
 * {@link encodeBase64} writes. Every other text is `undefined`: a wrong alphabet, embedded
 * whitespace, wrong padding, and a non-zero unused trailing bit alike.
 *
 * @remarks
 * The accepted grammar is the RFC 4648 §4 form in full: the standard alphabet, a length on the
 * four-character group boundary, `=` padding only at the end, and zero in every unused trailing
 * bit. `'aa=='` therefore fails where `'aQ=='` — the canonical spelling of the same leading byte —
 * succeeds. `undefined` is the only failure mode; nothing here throws.
 *
 * @param text - The text to decode.
 * @returns The decoded bytes, or `undefined` when `text` is not canonical §4 Base64.
 *
 * @example
 * ```ts
 * decodeBase64('aGk=') // Uint8Array [104, 105]
 * decodeBase64('aa==') // undefined
 * ```
 */
export function decodeBase64(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (text.length % 4 !== 0) return undefined
	const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
	const bytes = new Uint8Array((text.length / 4) * 3 - padding)
	if (text.length === 0) return bytes
	const last = text.length - 4
	let cursor = 0
	for (let index = 0; index < last; index += 4) {
		const a = text.charCodeAt(index)
		const b = text.charCodeAt(index + 1)
		const c = text.charCodeAt(index + 2)
		const d = text.charCodeAt(index + 3)
		const first =
			a >= 0x41 && a <= 0x5a
				? a - 0x41
				: a >= 0x61 && a <= 0x7a
					? a - 0x47
					: a >= 0x30 && a <= 0x39
						? a + 4
						: a === 0x2b
							? 62
							: a === 0x2f
								? 63
								: undefined
		const second =
			b >= 0x41 && b <= 0x5a
				? b - 0x41
				: b >= 0x61 && b <= 0x7a
					? b - 0x47
					: b >= 0x30 && b <= 0x39
						? b + 4
						: b === 0x2b
							? 62
							: b === 0x2f
								? 63
								: undefined
		const third =
			c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2b
							? 62
							: c === 0x2f
								? 63
								: undefined
		const fourth =
			d >= 0x41 && d <= 0x5a
				? d - 0x41
				: d >= 0x61 && d <= 0x7a
					? d - 0x47
					: d >= 0x30 && d <= 0x39
						? d + 4
						: d === 0x2b
							? 62
							: d === 0x2f
								? 63
								: undefined
		if (first === undefined || second === undefined) return undefined
		if (third === undefined || fourth === undefined) return undefined
		const value = (first << 18) | (second << 12) | (third << 6) | fourth
		bytes[cursor] = value >> 16
		bytes[cursor + 1] = value >> 8
		bytes[cursor + 2] = value
		cursor += 3
	}
	const a = text.charCodeAt(last)
	const b = text.charCodeAt(last + 1)
	const c = text.charCodeAt(last + 2)
	const d = text.charCodeAt(last + 3)
	const first =
		a >= 0x41 && a <= 0x5a
			? a - 0x41
			: a >= 0x61 && a <= 0x7a
				? a - 0x47
				: a >= 0x30 && a <= 0x39
					? a + 4
					: a === 0x2b
						? 62
						: a === 0x2f
							? 63
							: undefined
	const second =
		b >= 0x41 && b <= 0x5a
			? b - 0x41
			: b >= 0x61 && b <= 0x7a
				? b - 0x47
				: b >= 0x30 && b <= 0x39
					? b + 4
					: b === 0x2b
						? 62
						: b === 0x2f
							? 63
							: undefined
	const third =
		padding === 2
			? 0
			: c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2b
							? 62
							: c === 0x2f
								? 63
								: undefined
	const fourth =
		padding !== 0
			? 0
			: d >= 0x41 && d <= 0x5a
				? d - 0x41
				: d >= 0x61 && d <= 0x7a
					? d - 0x47
					: d >= 0x30 && d <= 0x39
						? d + 4
						: d === 0x2b
							? 62
							: d === 0x2f
								? 63
								: undefined
	if (first === undefined || second === undefined) return undefined
	if (third === undefined || fourth === undefined) return undefined
	if (padding === 2 && (second & 0x0f) !== 0) return undefined
	if (padding === 1 && (third & 0x03) !== 0) return undefined
	const value = (first << 18) | (second << 12) | (third << 6) | fourth
	bytes[cursor] = value >> 16
	if (padding < 2) bytes[cursor + 1] = value >> 8
	if (padding === 0) bytes[cursor + 2] = value
	return bytes
}

/**
 * Encodes a byte sequence as unpadded base64url, in the RFC 4648 §5 url alphabet (`-`, `_`) with
 * the padding removed. That spelling is the canonical form and the only form
 * {@link decodeBase64URL} accepts. Total: encoding cannot fail.
 *
 * @remarks
 * The walk reads the §5 alphabet directly and writes no padding: a final group of one byte
 * writes two characters, and a final group of two bytes writes three.
 *
 * @param bytes - The bytes to encode.
 * @returns The canonical unpadded base64url text.
 *
 * @example
 * ```ts
 * encodeBase64URL(new Uint8Array([104, 105])) // 'aGk'
 * ```
 */
export function encodeBase64URL(bytes: Uint8Array): string {
	const alphabet = BASE64_URL_ALPHABET
	const rest = bytes.length % 3
	const whole = bytes.length - rest
	const codes = new Uint8Array(Math.floor(bytes.length / 3) * 4 + (rest === 0 ? 0 : rest + 1))
	let cursor = 0
	for (let index = 0; index < whole; index += 3) {
		const value =
			((bytes[index] ?? 0) << 16) | ((bytes[index + 1] ?? 0) << 8) | (bytes[index + 2] ?? 0)
		codes[cursor] = alphabet.charCodeAt(value >> 18)
		codes[cursor + 1] = alphabet.charCodeAt((value >> 12) & 0x3f)
		codes[cursor + 2] = alphabet.charCodeAt((value >> 6) & 0x3f)
		codes[cursor + 3] = alphabet.charCodeAt(value & 0x3f)
		cursor += 4
	}
	if (rest > 0) {
		const value = ((bytes[whole] ?? 0) << 16) | (rest === 2 ? (bytes[whole + 1] ?? 0) << 8 : 0)
		codes[cursor] = alphabet.charCodeAt(value >> 18)
		codes[cursor + 1] = alphabet.charCodeAt((value >> 12) & 0x3f)
		if (rest === 2) codes[cursor + 2] = alphabet.charCodeAt((value >> 6) & 0x3f)
	}
	return UTF8_DECODER.decode(codes)
}

/**
 * Decodes canonical base64url text into its bytes, reading back exactly what
 * {@link encodeBase64URL} writes. A padded text, a `+`, and a `/` belong to the §4 face and are
 * `undefined` here.
 *
 * @remarks
 * The accepted grammar is the RFC 4648 §5 form in full: the url alphabet, no padding, and zero in
 * every unused trailing bit. `'-_-_'` therefore decodes where `'+/+/'` and `'aGk='` do not.
 * `undefined` is the only failure mode; nothing here throws.
 *
 * @param text - The text to decode.
 * @returns The decoded bytes, or `undefined` when `text` is not canonical §5 base64url.
 *
 * @example
 * ```ts
 * decodeBase64URL('aGk') // Uint8Array [104, 105]
 * decodeBase64URL('aGk=') // undefined
 * ```
 */
export function decodeBase64URL(text: string): Uint8Array<ArrayBuffer> | undefined {
	const remainder = text.length % 4
	if (remainder === 1) return undefined
	const whole = text.length - remainder
	const bytes = new Uint8Array((whole / 4) * 3 + (remainder === 0 ? 0 : remainder - 1))
	let cursor = 0
	for (let index = 0; index < whole; index += 4) {
		const a = text.charCodeAt(index)
		const b = text.charCodeAt(index + 1)
		const c = text.charCodeAt(index + 2)
		const d = text.charCodeAt(index + 3)
		const first =
			a >= 0x41 && a <= 0x5a
				? a - 0x41
				: a >= 0x61 && a <= 0x7a
					? a - 0x47
					: a >= 0x30 && a <= 0x39
						? a + 4
						: a === 0x2d
							? 62
							: a === 0x5f
								? 63
								: undefined
		const second =
			b >= 0x41 && b <= 0x5a
				? b - 0x41
				: b >= 0x61 && b <= 0x7a
					? b - 0x47
					: b >= 0x30 && b <= 0x39
						? b + 4
						: b === 0x2d
							? 62
							: b === 0x5f
								? 63
								: undefined
		const third =
			c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2d
							? 62
							: c === 0x5f
								? 63
								: undefined
		const fourth =
			d >= 0x41 && d <= 0x5a
				? d - 0x41
				: d >= 0x61 && d <= 0x7a
					? d - 0x47
					: d >= 0x30 && d <= 0x39
						? d + 4
						: d === 0x2d
							? 62
							: d === 0x5f
								? 63
								: undefined
		if (first === undefined || second === undefined) return undefined
		if (third === undefined || fourth === undefined) return undefined
		const value = (first << 18) | (second << 12) | (third << 6) | fourth
		bytes[cursor] = value >> 16
		bytes[cursor + 1] = value >> 8
		bytes[cursor + 2] = value
		cursor += 3
	}
	if (remainder === 0) return bytes
	const a = text.charCodeAt(whole)
	const b = text.charCodeAt(whole + 1)
	const c = text.charCodeAt(whole + 2)
	const first =
		a >= 0x41 && a <= 0x5a
			? a - 0x41
			: a >= 0x61 && a <= 0x7a
				? a - 0x47
				: a >= 0x30 && a <= 0x39
					? a + 4
					: a === 0x2d
						? 62
						: a === 0x5f
							? 63
							: undefined
	const second =
		b >= 0x41 && b <= 0x5a
			? b - 0x41
			: b >= 0x61 && b <= 0x7a
				? b - 0x47
				: b >= 0x30 && b <= 0x39
					? b + 4
					: b === 0x2d
						? 62
						: b === 0x5f
							? 63
							: undefined
	const third =
		remainder === 2
			? 0
			: c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2d
							? 62
							: c === 0x5f
								? 63
								: undefined
	if (first === undefined || second === undefined || third === undefined) return undefined
	if (remainder === 2 && (second & 0x0f) !== 0) return undefined
	if (remainder === 3 && (third & 0x03) !== 0) return undefined
	const value = (first << 18) | (second << 12) | (third << 6)
	bytes[cursor] = value >> 16
	if (remainder === 3) bytes[cursor + 1] = value >> 8
	return bytes
}

/**
 * Encodes a byte sequence as lowercase hex, in the RFC 4648 §8 base16 alphabet, two digits per
 * byte. That spelling is the canonical form and the only form {@link decodeHex} accepts. Total:
 * encoding cannot fail.
 *
 * @remarks
 * The specification's §8 table spells the alphabet uppercase; this package spells it lowercase, a
 * deliberate departure matching every producer the fleet already reads, and one canonical spelling
 * per input is what forces a single choice.
 *
 * @param bytes - The bytes to encode.
 * @returns The canonical lowercase hex text.
 *
 * @example
 * ```ts
 * encodeHex(new Uint8Array([0xab])) // 'ab'
 * ```
 */
export function encodeHex(bytes: Uint8Array): string {
	const alphabet = HEX_ALPHABET
	const codes = new Uint8Array(bytes.length * 2)
	for (let index = 0; index < bytes.length; index++) {
		const byte = bytes[index] ?? 0
		codes[index * 2] = alphabet.charCodeAt(byte >> 4)
		codes[index * 2 + 1] = alphabet.charCodeAt(byte & 0x0f)
	}
	return UTF8_DECODER.decode(codes)
}

/**
 * Decodes canonical lowercase hex text into its bytes, reading back exactly what {@link encodeHex}
 * writes. An uppercase digit, an odd length, a `0x` prefix, whitespace, and any character outside
 * the alphabet are `undefined`.
 *
 * @remarks
 * `'AB'` re-encodes as `'ab'`, so admitting it would break the canonical-form law, and every other
 * refusal here closes for that same reason. `undefined` is the only failure mode; nothing here
 * throws.
 *
 * @param text - The text to decode.
 * @returns The decoded bytes, or `undefined` when `text` is not canonical lowercase hex.
 *
 * @example
 * ```ts
 * decodeHex('ab') // Uint8Array [171]
 * decodeHex('AB') // undefined
 * ```
 */
export function decodeHex(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (text.length % 2 !== 0) return undefined
	const bytes = new Uint8Array(text.length / 2)
	for (let index = 0; index < bytes.length; index++) {
		const a = text.charCodeAt(index * 2)
		const b = text.charCodeAt(index * 2 + 1)
		const high = a >= 0x30 && a <= 0x39 ? a - 0x30 : a >= 0x61 && a <= 0x66 ? a - 0x57 : undefined
		const low = b >= 0x30 && b <= 0x39 ? b - 0x30 : b >= 0x61 && b <= 0x66 ? b - 0x57 : undefined
		if (high === undefined || low === undefined) return undefined
		bytes[index] = (high << 4) | low
	}
	return bytes
}

// === The measures
//
// A measure answers its coding's byte-side size question, and `undefined` for a text the coding
// refuses. Which text it reads belongs to the coding, the same way the encode direction does: an
// RFC 4648 face's wire form is text, so `measureBase64`, `measureBase64URL`, and `measureHex` take
// wire text and count the native bytes their decoders would allocate; UTF-8's wire form is bytes,
// so `measureUTF8` takes native text and counts the wire bytes `encodeUTF8` would write. Every one
// of them walks the same grammar its partner walks and allocates no output buffer, which is the
// whole reason it exists: a measure that decodes has measured nothing. `measureBase64`,
// `measureBase64URL`, and `measureHex` therefore repeat the §4, §5, and §8 walks rather than
// calling their decoders, and `measureUTF8` walks the code units rather than calling
// `encodeUTF8`, so no measure reaches the function it answers for. The law sweeps in
// tests/src/core/helpers.test.ts hold each measure against that function, two independent walks
// per face.

/**
 * Measures the byte length canonical standard Base64 text decodes to, without allocating those
 * bytes, and answers `undefined` for exactly the texts {@link decodeBase64} refuses.
 *
 * @remarks
 * Keeps the sound triple `measureBase64(text) === decodeBase64(text)?.length` for every string,
 * walking the full RFC 4648 §4 grammar — the length residue, the padding placement, the alphabet
 * membership, and the unused trailing bits. Leaving the decoded bytes unallocated is its reason to
 * exist, so it repeats that walk rather than asking {@link decodeBase64}. `undefined` is the only
 * failure mode; nothing here throws.
 *
 * @param text - The text to measure.
 * @returns The decoded byte length, or `undefined` when `text` is not canonical §4 Base64.
 *
 * @example
 * ```ts
 * measureBase64('aGk=') // 2
 * measureBase64('aa==') // undefined
 * ```
 */
export function measureBase64(text: string): number | undefined {
	if (text.length % 4 !== 0) return undefined
	const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
	if (text.length === 0) return 0
	const last = text.length - 4
	for (let index = 0; index < last; index += 4) {
		const a = text.charCodeAt(index)
		const b = text.charCodeAt(index + 1)
		const c = text.charCodeAt(index + 2)
		const d = text.charCodeAt(index + 3)
		const first =
			a >= 0x41 && a <= 0x5a
				? a - 0x41
				: a >= 0x61 && a <= 0x7a
					? a - 0x47
					: a >= 0x30 && a <= 0x39
						? a + 4
						: a === 0x2b
							? 62
							: a === 0x2f
								? 63
								: undefined
		const second =
			b >= 0x41 && b <= 0x5a
				? b - 0x41
				: b >= 0x61 && b <= 0x7a
					? b - 0x47
					: b >= 0x30 && b <= 0x39
						? b + 4
						: b === 0x2b
							? 62
							: b === 0x2f
								? 63
								: undefined
		const third =
			c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2b
							? 62
							: c === 0x2f
								? 63
								: undefined
		const fourth =
			d >= 0x41 && d <= 0x5a
				? d - 0x41
				: d >= 0x61 && d <= 0x7a
					? d - 0x47
					: d >= 0x30 && d <= 0x39
						? d + 4
						: d === 0x2b
							? 62
							: d === 0x2f
								? 63
								: undefined
		if (first === undefined || second === undefined) return undefined
		if (third === undefined || fourth === undefined) return undefined
	}
	const a = text.charCodeAt(last)
	const b = text.charCodeAt(last + 1)
	const c = text.charCodeAt(last + 2)
	const d = text.charCodeAt(last + 3)
	const first =
		a >= 0x41 && a <= 0x5a
			? a - 0x41
			: a >= 0x61 && a <= 0x7a
				? a - 0x47
				: a >= 0x30 && a <= 0x39
					? a + 4
					: a === 0x2b
						? 62
						: a === 0x2f
							? 63
							: undefined
	const second =
		b >= 0x41 && b <= 0x5a
			? b - 0x41
			: b >= 0x61 && b <= 0x7a
				? b - 0x47
				: b >= 0x30 && b <= 0x39
					? b + 4
					: b === 0x2b
						? 62
						: b === 0x2f
							? 63
							: undefined
	const third =
		padding === 2
			? 0
			: c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2b
							? 62
							: c === 0x2f
								? 63
								: undefined
	const fourth =
		padding !== 0
			? 0
			: d >= 0x41 && d <= 0x5a
				? d - 0x41
				: d >= 0x61 && d <= 0x7a
					? d - 0x47
					: d >= 0x30 && d <= 0x39
						? d + 4
						: d === 0x2b
							? 62
							: d === 0x2f
								? 63
								: undefined
	if (first === undefined || second === undefined) return undefined
	if (third === undefined || fourth === undefined) return undefined
	if (padding === 2 && (second & 0x0f) !== 0) return undefined
	if (padding === 1 && (third & 0x03) !== 0) return undefined
	return (text.length / 4) * 3 - padding
}

/**
 * Measures the byte length canonical base64url text decodes to, without allocating those bytes,
 * and answers `undefined` for exactly the texts {@link decodeBase64URL} refuses.
 *
 * @remarks
 * Keeps the sound triple `measureBase64URL(text) === decodeBase64URL(text)?.length` for every
 * string, walking the full RFC 4648 §5 grammar — the url alphabet, which holds no `+`, `/`, or
 * `=`, a length that is not 4k + 1, and the unused trailing bits. Leaving the decoded bytes
 * unallocated is its reason to exist, so it repeats the walk of {@link decodeBase64URL} rather
 * than asking it. `undefined` is the only failure mode; nothing here throws.
 *
 * @param text - The text to measure.
 * @returns The decoded byte length, or `undefined` when `text` is not canonical §5 base64url.
 *
 * @example
 * ```ts
 * measureBase64URL('aGk') // 2
 * measureBase64URL('aa') // undefined
 * ```
 */
export function measureBase64URL(text: string): number | undefined {
	const remainder = text.length % 4
	if (remainder === 1) return undefined
	const whole = text.length - remainder
	for (let index = 0; index < whole; index += 4) {
		const a = text.charCodeAt(index)
		const b = text.charCodeAt(index + 1)
		const c = text.charCodeAt(index + 2)
		const d = text.charCodeAt(index + 3)
		const first =
			a >= 0x41 && a <= 0x5a
				? a - 0x41
				: a >= 0x61 && a <= 0x7a
					? a - 0x47
					: a >= 0x30 && a <= 0x39
						? a + 4
						: a === 0x2d
							? 62
							: a === 0x5f
								? 63
								: undefined
		const second =
			b >= 0x41 && b <= 0x5a
				? b - 0x41
				: b >= 0x61 && b <= 0x7a
					? b - 0x47
					: b >= 0x30 && b <= 0x39
						? b + 4
						: b === 0x2d
							? 62
							: b === 0x5f
								? 63
								: undefined
		const third =
			c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2d
							? 62
							: c === 0x5f
								? 63
								: undefined
		const fourth =
			d >= 0x41 && d <= 0x5a
				? d - 0x41
				: d >= 0x61 && d <= 0x7a
					? d - 0x47
					: d >= 0x30 && d <= 0x39
						? d + 4
						: d === 0x2d
							? 62
							: d === 0x5f
								? 63
								: undefined
		if (first === undefined || second === undefined) return undefined
		if (third === undefined || fourth === undefined) return undefined
	}
	if (remainder === 0) return (whole / 4) * 3
	const a = text.charCodeAt(whole)
	const b = text.charCodeAt(whole + 1)
	const c = text.charCodeAt(whole + 2)
	const first =
		a >= 0x41 && a <= 0x5a
			? a - 0x41
			: a >= 0x61 && a <= 0x7a
				? a - 0x47
				: a >= 0x30 && a <= 0x39
					? a + 4
					: a === 0x2d
						? 62
						: a === 0x5f
							? 63
							: undefined
	const second =
		b >= 0x41 && b <= 0x5a
			? b - 0x41
			: b >= 0x61 && b <= 0x7a
				? b - 0x47
				: b >= 0x30 && b <= 0x39
					? b + 4
					: b === 0x2d
						? 62
						: b === 0x5f
							? 63
							: undefined
	const third =
		remainder === 2
			? 0
			: c >= 0x41 && c <= 0x5a
				? c - 0x41
				: c >= 0x61 && c <= 0x7a
					? c - 0x47
					: c >= 0x30 && c <= 0x39
						? c + 4
						: c === 0x2d
							? 62
							: c === 0x5f
								? 63
								: undefined
	if (first === undefined || second === undefined || third === undefined) return undefined
	if (remainder === 2 && (second & 0x0f) !== 0) return undefined
	if (remainder === 3 && (third & 0x03) !== 0) return undefined
	return (whole / 4) * 3 + remainder - 1
}

/**
 * Measures the byte length canonical lowercase hex text decodes to, without allocating those
 * bytes, and answers `undefined` for exactly the texts {@link decodeHex} refuses.
 *
 * @remarks
 * Keeps the sound triple `measureHex(text) === decodeHex(text)?.length` for every string, walking
 * the full RFC 4648 §8 grammar — the even length and the lowercase alphabet membership, which
 * holds no uppercase digit — and answering half the length only after that walk admits the text.
 * Leaving the decoded bytes unallocated is its reason to exist, so it repeats that walk rather
 * than asking {@link decodeHex}. `undefined` is the only failure mode; nothing here throws.
 *
 * @param text - The text to measure.
 * @returns The decoded byte length, or `undefined` when `text` is not canonical lowercase hex.
 *
 * @example
 * ```ts
 * measureHex('abcd') // 2
 * measureHex('AB') // undefined
 * ```
 */
export function measureHex(text: string): number | undefined {
	if (text.length % 2 !== 0) return undefined
	for (let index = 0; index < text.length; index++) {
		const code = text.charCodeAt(index)
		if (!(code >= 0x30 && code <= 0x39) && !(code >= 0x61 && code <= 0x66)) return undefined
	}
	return text.length / 2
}

/**
 * Measures the UTF-8 byte length text encodes to, without allocating those bytes, and answers
 * `undefined` for exactly the ill-formed strings {@link encodeUTF8} refuses.
 *
 * @remarks
 * Keeps the sound triple `measureUTF8(text) === encodeUTF8(text)?.length` for every string. The
 * direction is the charset's rather than the RFC 4648 faces': UTF-8's wire form is bytes, so this
 * measure reads native text and counts the wire bytes {@link encodeUTF8} would write — one per
 * code point under U+0080, two under U+0800, three under U+10000, and four beyond it. Leaving
 * those bytes unallocated is its reason to exist, so it walks the code units rather than asking
 * {@link encodeUTF8}.
 *
 * `computeBytes` in `@orkestrel/scaffold` answers a different question for a lone surrogate: it
 * counts the three bytes `TextEncoder` writes for the replacement character, where this measure
 * answers `undefined`. That divergence is deliberate — the strict door this package keeps on every
 * face — and a consumer wanting the replacement count calls the counter that produces it.
 *
 * @param text - The text to measure.
 * @returns The UTF-8 byte length, or `undefined` when `text` is ill-formed.
 *
 * @example
 * ```ts
 * measureUTF8('hi') // 2
 * measureUTF8('\ud800') // undefined
 * ```
 */
export function measureUTF8(text: string): number | undefined {
	if (!text.isWellFormed()) return undefined
	let total = 0
	for (let index = 0; index < text.length; index++) {
		const unit = text.charCodeAt(index)
		total += unit < 0x80 ? 1 : unit < 0x800 || (unit >= 0xd800 && unit <= 0xdfff) ? 2 : 3
	}
	return total
}

// === The UTF-8 coding
//
// The charset codings run the other way round from the RFC 4648 faces. A charset's wire form is
// bytes and its native form is text, so `encodeUTF8` takes text and answers bytes and `decodeUTF8`
// takes bytes and answers text. The two laws are unchanged under that inversion: encoding a text
// and decoding the result returns the text, and decoding admitted bytes and re-encoding them
// returns those bytes.
//
// `encodeUTF8` refuses exactly the ill-formed strings, which `String.prototype.isWellFormed`
// already names, and emits the RFC 3629 shortest form for everything else. `decodeUTF8` reads the
// same grammar in reverse through the host's fatal decoder, UTF8_DECODER, and refuses every
// non-shortest or out-of-range spelling: a lead byte the grammar has no width for (0xC0, 0xC1, and
// 0xF5 through 0xFF), a continuation byte that is not 0b10xxxxxx, a sequence the buffer truncates,
// an overlong three- or four-byte form, an encoded surrogate, and a code point past U+10FFFF. A leading BOM is data here rather than a signal:
// U+FEFF encodes to EF BB BF and those bytes decode back to U+FEFF, because the round-trip law
// admits no byte the decoder is allowed to discard.

/**
 * Encodes text as UTF-8 bytes, in the RFC 3629 shortest form for every code point — the canonical
 * spelling, and the only form {@link decodeUTF8} accepts. Ill-formed text is the one refusal: a
 * lone surrogate has no UTF-8 spelling, so the answer is `undefined`.
 *
 * @remarks
 * The refused set is `String.prototype.isWellFormed`'s own: the strings it reports false for are
 * exactly the strings refused here. U+FEFF encodes to its own bytes wherever it sits, leading
 * position included; this coding reads no byte order mark.
 *
 * @param text - The text to encode.
 * @returns The UTF-8 bytes, or `undefined` when `text` is ill-formed.
 *
 * @example
 * ```ts
 * encodeUTF8('hi') // Uint8Array [104, 105]
 * encodeUTF8('\ud800') // undefined
 * ```
 */
export function encodeUTF8(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (!text.isWellFormed()) return undefined
	const bytes = Array.from(text).flatMap((character) => {
		const point = character.codePointAt(0) ?? 0
		if (point < 0x80) {
			return [point]
		} else if (point < 0x800) {
			return [0xc0 | (point >> 6), 0x80 | (point & 0x3f)]
		} else if (point < 0x10000) {
			return [0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f)]
		} else {
			return [
				0xf0 | (point >> 18),
				0x80 | ((point >> 12) & 0x3f),
				0x80 | ((point >> 6) & 0x3f),
				0x80 | (point & 0x3f),
			]
		}
	})
	return Uint8Array.from(bytes)
}

/**
 * Decodes UTF-8 bytes into their text, reading back exactly what {@link encodeUTF8} writes. An
 * overlong spelling, an encoded surrogate, a code point past U+10FFFF, a truncated sequence, a
 * stray continuation byte, and a lead byte outside the grammar are `undefined`. A leading BOM is
 * kept as U+FEFF rather than stripped.
 *
 * @remarks
 * The host's fatal UTF-8 decoder reads the bytes, with `ignoreBOM` set: the round-trip law leaves
 * the decoder no byte it may discard, which is what keeps that leading BOM. A view over a
 * `SharedArrayBuffer` or a resizable `ArrayBuffer` is decoded from a copy, because a browser's
 * decoder can refuse one. A view of length 0 decodes to `''`, a detached view and a view a shrink
 * left out of bounds included. `undefined` is the only failure mode; nothing here throws.
 *
 * @param bytes - The bytes to decode.
 * @returns The decoded text, or `undefined` when `bytes` are not strict UTF-8.
 *
 * @example
 * ```ts
 * decodeUTF8(new Uint8Array([104, 105])) // 'hi'
 * decodeUTF8(new Uint8Array([0xc0, 0x80])) // undefined
 * ```
 */
export function decodeUTF8(bytes: Uint8Array): string | undefined {
	if (bytes.length === 0) return ''
	// Chromium 153 refuses a view over a shared or a resizable buffer (read 2026-11-20), so copy it.
	const view =
		bytes.buffer instanceof ArrayBuffer && !bytes.buffer.resizable ? bytes : new Uint8Array(bytes)
	try {
		return UTF8_DECODER.decode(view)
	} catch {
		return undefined
	}
}

// === The ISO-8859-1 coding
//
// Latin-1 is the identity on a byte: byte `b` is code point U+00`b`, and nothing else. That makes
// the decode direction total — every one of the 256 byte values names a character — so this is the
// one coding here whose decoder cannot fail, and the only failure left is a text carrying a code
// unit past 0xFF. The band 0x80-0x9F is the C1 control block under this coding, which is exactly
// where Windows-1252 puts its printable characters instead; the WHATWG `latin1` label names the
// windows-1252 coding rather than this one.

/**
 * Encodes text as ISO/IEC 8859-1 bytes, writing each code unit as the byte of the same value,
 * which is the whole of that coding. A code unit past 0xFF has no byte here, so a text carrying
 * one is `undefined`.
 *
 * @remarks
 * Every surrogate sits past 0xFF, so a text carrying a lone one is refused with the rest.
 *
 * @param text - The text to encode.
 * @returns The Latin-1 bytes, or `undefined` when a code unit exceeds 0xFF.
 *
 * @example
 * ```ts
 * encodeLatin1('hi') // Uint8Array [104, 105]
 * encodeLatin1('Ā') // undefined
 * ```
 */
export function encodeLatin1(text: string): Uint8Array<ArrayBuffer> | undefined {
	const bytes = new Uint8Array(text.length)
	for (const index of bytes.keys()) {
		const unit = text.charCodeAt(index)
		if (unit > 0xff) return undefined
		bytes[index] = unit
	}
	return bytes
}

/**
 * Decodes ISO/IEC 8859-1 bytes into their text, reading each byte as the code point of the same
 * value. Total: every byte names a character, so there is no failure mode and no `undefined`
 * return.
 *
 * @remarks
 * `isLatin1` guards the encode direction instead, because this side refuses nothing. Do not reach
 * for the WHATWG `latin1` label to check this coding — that label names windows-1252, which
 * disagrees across 0x80-0x9F.
 *
 * @param bytes - The bytes to decode.
 * @returns The decoded text.
 *
 * @example
 * ```ts
 * decodeLatin1(new Uint8Array([104, 105])) // 'hi'
 * decodeLatin1(new Uint8Array([0xe9])) // 'é' — total: every byte names a character
 * ```
 */
export function decodeLatin1(bytes: Uint8Array): string {
	return Iterator.from(bytes)
		.map((byte) => String.fromCharCode(byte))
		.toArray()
		.join('')
}

// === The Windows-1252 coding
//
// The code page is the Latin-1 identity outside 0x80-0x9F and WINDOWS_1252_HIGH inside it, and the
// table's omissions are the refusal: 0x81, 0x8D, 0x8F, 0x90, and 0x9D name no character, so
// `decodeWindows1252` answers `undefined` for them. The defined mapping is a bijection, so
// `encodeWindows1252` is its inverse and refuses exactly the characters outside its image — every
// C1 control among them, because no defined slot maps into U+0080-U+009F.

/**
 * Encodes text as Windows-1252 bytes, inverting the mapping {@link decodeWindows1252} reads: the
 * identity under U+0080 and across U+00A0-U+00FF, and the reverse of the high table between them.
 * A character outside that image is `undefined`, every C1 control included.
 *
 * @remarks
 * The code page's defined slots reach none of U+0080-U+009F, which is why every C1 control sits
 * outside the image.
 *
 * @param text - The text to encode.
 * @returns The Windows-1252 bytes, or `undefined` when a character is outside the code page.
 *
 * @example
 * ```ts
 * encodeWindows1252('€') // Uint8Array [128]
 * encodeWindows1252('\u0081') // undefined — an undefined code-page slot
 * ```
 */
export function encodeWindows1252(text: string): Uint8Array<ArrayBuffer> | undefined {
	const entries = Object.entries(WINDOWS_1252_HIGH)
	const bytes = new Uint8Array(text.length)
	for (const index of bytes.keys()) {
		const unit = text.charCodeAt(index)
		if (unit < 0x80 || (unit >= 0xa0 && unit <= 0xff)) {
			bytes[index] = unit
			continue
		}
		const entry = entries.find(([, point]) => point === unit)
		if (entry === undefined) return undefined
		bytes[index] = Number(entry[0])
	}
	return bytes
}

/**
 * Decodes Windows-1252 bytes into their text, reading 0x00-0x7F and 0xA0-0xFF as the identity and
 * 0x80-0x9F through the written-out high table. Bytes 0x81, 0x8D, 0x8F, 0x90, and 0x9D name no
 * character in the code page and are `undefined`.
 *
 * @remarks
 * The WHATWG Encoding index maps each of those bytes to its own C1 control, so a platform decoder
 * carrying that index disagrees with this one on exactly them. `undefined` is the only failure
 * mode; nothing here throws.
 *
 * @param bytes - The bytes to decode.
 * @returns The decoded text, or `undefined` when a byte is an undefined code-page slot.
 *
 * @example
 * ```ts
 * decodeWindows1252(new Uint8Array([128])) // '€'
 * decodeWindows1252(new Uint8Array([0x81])) // undefined
 * ```
 */
export function decodeWindows1252(bytes: Uint8Array): string | undefined {
	const text: string[] = []
	for (const byte of bytes) {
		if (byte < 0x80 || byte >= 0xa0) {
			text.push(String.fromCharCode(byte))
			continue
		}
		const point = WINDOWS_1252_HIGH[byte]
		if (point === undefined) return undefined
		text.push(String.fromCharCode(point))
	}
	return text.join('')
}

// === The UTF-16LE coding
//
// Two bytes per code unit, low byte first. The text side is what JavaScript strings already are, so
// `encodeUTF16LE` writes the code units straight out and refuses only what has no UTF-16 spelling
// at all — an unpaired surrogate, which `String.prototype.isWellFormed` names. The byte side
// carries the two refusals the wire form adds: an odd length, which cannot be read as code units,
// and a surrogate the byte stream leaves unpaired. A leading FF FE is data here rather than a byte
// order mark: it decodes to U+FEFF and encodes back to those bytes, the same stance the UTF-8 face
// takes for EF BB BF.

/**
 * Encodes text as little-endian UTF-16 bytes, writing each code unit as its low byte then its high
 * byte, which is the whole coding. Ill-formed text is the one refusal: an unpaired surrogate is no
 * UTF-16 sequence, so the answer is `undefined`.
 *
 * @remarks
 * The refused set is `String.prototype.isWellFormed`'s own: the strings it reports false for are
 * exactly the strings refused here. A leading U+FEFF encodes to FF FE and is read back as U+FEFF;
 * this coding writes no byte order mark of its own.
 *
 * @param text - The text to encode.
 * @returns The UTF-16LE bytes, or `undefined` when `text` is ill-formed.
 *
 * @example
 * ```ts
 * encodeUTF16LE('hi') // Uint8Array [104, 0, 105, 0]
 * encodeUTF16LE('\ud800') // undefined
 * ```
 */
export function encodeUTF16LE(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (!text.isWellFormed()) return undefined
	const bytes = new Uint8Array(text.length * 2)
	for (const index of Array.from({ length: text.length }).keys()) {
		const unit = text.charCodeAt(index)
		bytes[index * 2] = unit & 0xff
		bytes[index * 2 + 1] = (unit >> 8) & 0xff
	}
	return bytes
}

/**
 * Decodes little-endian UTF-16 bytes into their text, reading two bytes per code unit, low byte
 * first. An odd length and an unpaired surrogate are `undefined`. A leading FF FE is kept as
 * U+FEFF rather than stripped.
 *
 * @remarks
 * An odd length is refused because the trailing byte completes no code unit, and an unpaired
 * surrogate because it spells no character — a lead with nothing after it, a lead followed by a
 * non-trail, and a trail with no lead alike. Keeping that leading FF FE is this coding's
 * documented departure from the platform's own default decoder. `undefined` is the only failure
 * mode; nothing here throws.
 *
 * @param bytes - The bytes to decode.
 * @returns The decoded text, or `undefined` when `bytes` are not well-formed UTF-16LE.
 *
 * @example
 * ```ts
 * decodeUTF16LE(new Uint8Array([104, 0, 105, 0])) // 'hi'
 * decodeUTF16LE(new Uint8Array([0x00, 0xd8])) // undefined
 * ```
 */
export function decodeUTF16LE(bytes: Uint8Array): string | undefined {
	if (bytes.length % 2 !== 0) return undefined
	const text: string[] = []
	const positions = Array.from({ length: bytes.length / 2 }, (_, index) => index * 2).values()
	for (const index of positions) {
		const unit = ((bytes[index + 1] ?? 0) << 8) | (bytes[index] ?? 0)
		if (unit >= 0xdc00 && unit <= 0xdfff) return undefined
		if (unit >= 0xd800 && unit <= 0xdbff) {
			if (index + 4 > bytes.length) return undefined
			const trail = ((bytes[index + 3] ?? 0) << 8) | (bytes[index + 2] ?? 0)
			if (trail < 0xdc00 || trail > 0xdfff) return undefined
			text.push(String.fromCharCode(unit, trail))
			positions.next()
			continue
		}
		text.push(String.fromCharCode(unit))
	}
	return text.join('')
}
