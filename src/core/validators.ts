import {
	CONTENT_CHUNK_AVG_SIZE,
	CONTENT_CHUNK_MAX_SIZE,
	CONTENT_CHUNK_MIN_SIZE,
} from './constants.js'
import type { ContentChunkerOptions } from './types.js'
import {
	decodeBase64,
	decodeBase64URL,
	decodeHex,
	decodeUTF8,
	decodeUTF16LE,
	decodeWindows1252,
	encodeLatin1,
} from './helpers.js'
import { isArrayBufferView, isRecord, isString, isUint8Array } from '@orkestrel/contract'

/**
 * Checks whether a value is canonical standard Base64 text — true for exactly the strings
 * {@link decodeBase64} answers bytes for. Total on any value: a number, `null`, or a byte sequence
 * is false rather than a throw.
 *
 * @remarks
 * Asking {@link decodeBase64} rather than re-deriving the §4 grammar is what keeps the guard and
 * the decoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is canonical §4 Base64 text; false otherwise.
 *
 * @example
 * ```ts
 * isBase64('aGk=') // true
 * isBase64('aGk') // false
 * ```
 */
export function isBase64(value: unknown): value is string {
	return isString(value) && decodeBase64(value) !== undefined
}

/**
 * Checks whether a value is canonical base64url text — true for exactly the strings
 * {@link decodeBase64URL} answers bytes for. A padded text, a `+`, and a `/` belong to the §4 face
 * and are false. Total on any value: a number, `null`, or a byte sequence is false rather than a
 * throw.
 *
 * @remarks
 * Asking {@link decodeBase64URL} rather than re-deriving the §5 grammar is what keeps the guard
 * and the decoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is canonical §5 base64url text; false otherwise.
 *
 * @example
 * ```ts
 * isBase64URL('aGk') // true
 * isBase64URL('aGk=') // false
 * ```
 */
export function isBase64URL(value: unknown): value is string {
	return isString(value) && decodeBase64URL(value) !== undefined
}

/**
 * Checks whether a value is canonical lowercase hex text — true for exactly the strings
 * {@link decodeHex} answers bytes for. An uppercase digit, an odd length, and a `0x` prefix are
 * false. Total on any value: a number, `null`, or a byte sequence is false rather than a throw.
 *
 * @remarks
 * Asking {@link decodeHex} rather than re-deriving the §8 grammar is what keeps the guard and the
 * decoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is canonical §8 lowercase hex text; false otherwise.
 *
 * @example
 * ```ts
 * isHex('ab') // true
 * isHex('AB') // false
 * ```
 */
export function isHex(value: unknown): value is string {
	return isString(value) && decodeHex(value) !== undefined
}

// === The charset guards
//
// `isArrayBufferView` reads the view slot first, so a proxy's `length` trap never reaches a decoder.

/**
 * Checks whether a value is bytes that decode as strict UTF-8 — true for exactly the byte
 * sequences {@link decodeUTF8} answers text for. An overlong spelling, an encoded surrogate, and a
 * truncated sequence are false. Total on any value: a string, `null`, a sibling view kind, or a
 * proxy is false rather than a throw.
 *
 * @remarks
 * Asking {@link decodeUTF8} rather than re-deriving the RFC 3629 grammar is what keeps the guard
 * and the decoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is a byte sequence in strict UTF-8; false otherwise.
 *
 * @example
 * ```ts
 * isUTF8(new Uint8Array([104, 105])) // true
 * isUTF8(new Uint8Array([0xc0, 0x80])) // false
 * ```
 */
export function isUTF8(value: unknown): value is Uint8Array {
	return isArrayBufferView(value) && isUint8Array(value) && decodeUTF8(value) !== undefined
}

/**
 * Checks whether a value is text ISO/IEC 8859-1 can encode — true for exactly the strings
 * {@link encodeLatin1} answers bytes for. This coding's guard names the encode side because its
 * decoder is total and refuses nothing there. Total on any value: a number, `null`, or a byte
 * sequence is false rather than a throw.
 *
 * @remarks
 * Asking {@link encodeLatin1} rather than re-deriving the 0xFF ceiling is what keeps the guard and
 * the encoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is text every code unit of which fits one Latin-1 byte; false otherwise.
 *
 * @example
 * ```ts
 * isLatin1('hi') // true
 * isLatin1('Ā') // false
 * ```
 */
export function isLatin1(value: unknown): value is string {
	return isString(value) && encodeLatin1(value) !== undefined
}

/**
 * Checks whether a value is bytes that decode as Windows-1252 — true for exactly the byte
 * sequences {@link decodeWindows1252} answers text for. Bytes 0x81, 0x8D, 0x8F, 0x90, and 0x9D are
 * undefined slots of the code page and are false. Total on any value: a string, `null`, a sibling
 * view kind, or a proxy is false rather than a throw.
 *
 * @remarks
 * Asking {@link decodeWindows1252} rather than re-deriving the code page is what keeps the guard
 * and the decoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is a byte sequence of defined Windows-1252 slots; false otherwise.
 *
 * @example
 * ```ts
 * isWindows1252(new Uint8Array([128])) // true
 * isWindows1252(new Uint8Array([0x81])) // false
 * ```
 */
export function isWindows1252(value: unknown): value is Uint8Array {
	return isArrayBufferView(value) && isUint8Array(value) && decodeWindows1252(value) !== undefined
}

/**
 * Checks whether a value is bytes that decode as UTF-16LE — true for exactly the byte sequences
 * {@link decodeUTF16LE} answers text for. An odd length and an unpaired surrogate are false. Total
 * on any value: a string, `null`, a sibling view kind, or a proxy is false rather than a throw.
 *
 * @remarks
 * Asking {@link decodeUTF16LE} rather than re-deriving the UTF-16 grammar is what keeps the guard
 * and the decoder from drifting apart.
 *
 * @param value - The value to test.
 * @returns True if `value` is a byte sequence in well-formed UTF-16LE; false otherwise.
 *
 * @example
 * ```ts
 * isUTF16LE(new Uint8Array([104, 0])) // true
 * isUTF16LE(new Uint8Array([104])) // false
 * ```
 */
export function isUTF16LE(value: unknown): value is Uint8Array {
	return isArrayBufferView(value) && isUint8Array(value) && decodeUTF16LE(value) !== undefined
}

/**
 * Checks whether a value conforms to {@link ContentChunkerOptions} with positive safe-integer
 * bounds ordered `minSize <= avgSize <= maxSize`.
 *
 * @param value - The value to test.
 * @returns True if `value` is a valid options record; false otherwise.
 *
 * @example
 * ```ts
 * isContentChunkerOptions({ minSize: 512, avgSize: 2048, maxSize: 8192 }) // true
 * isContentChunkerOptions({ minSize: 4096, maxSize: 1024 }) // false
 * ```
 */
export function isContentChunkerOptions(value: unknown): value is ContentChunkerOptions {
	if (!isRecord(value)) return false
	try {
		for (const key of Object.keys(value)) {
			if (key !== 'minSize' && key !== 'avgSize' && key !== 'maxSize') return false
		}
		const minRaw: unknown = Reflect.get(value, 'minSize')
		const avgRaw: unknown = Reflect.get(value, 'avgSize')
		const maxRaw: unknown = Reflect.get(value, 'maxSize')
		if (
			minRaw !== undefined &&
			(typeof minRaw !== 'number' || !Number.isSafeInteger(minRaw) || minRaw < 1)
		) {
			return false
		}
		if (
			avgRaw !== undefined &&
			(typeof avgRaw !== 'number' || !Number.isSafeInteger(avgRaw) || avgRaw < 1)
		) {
			return false
		}
		if (
			maxRaw !== undefined &&
			(typeof maxRaw !== 'number' || !Number.isSafeInteger(maxRaw) || maxRaw < 1)
		) {
			return false
		}
		const minSize = typeof minRaw === 'number' ? minRaw : CONTENT_CHUNK_MIN_SIZE
		const avgSize = typeof avgRaw === 'number' ? avgRaw : CONTENT_CHUNK_AVG_SIZE
		const maxSize = typeof maxRaw === 'number' ? maxRaw : CONTENT_CHUNK_MAX_SIZE
		return minSize <= avgSize && avgSize <= maxSize
	} catch {
		return false
	}
}
