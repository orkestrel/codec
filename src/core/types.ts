/**
 * Encapsulates the host UTF-8 and UTF-16LE coding primitives behind non-throwing, prototype-safe
 * calls that keep streaming decoder state unreachable from callers.
 */
export interface HostCodecInterface {
	/**
	 * Decodes strict UTF-8 or UTF-16LE bytes without mutating shared streaming state or throwing.
	 *
	 * @param bytes - The byte sequence to decode.
	 * @param encoding - The encoding label (`'utf-8'` value or `'utf-16le'` value), defaulting to
	 *   the `'utf-8'` label.
	 * @returns The decoded text, or the `undefined` value when the `bytes` argument is invalid or
	 *   the `encoding` label is unsupported.
	 *
	 * @example
	 * ```ts
	 * import { HostCodec } from '@orkestrel/codec'
	 *
	 * const codec = new HostCodec()
	 * codec.decode(new Uint8Array([104, 105])) // 'hi'
	 * codec.decode(new Uint8Array([104, 0, 105, 0]), 'utf-16le') // 'hi'
	 * ```
	 */
	decode(bytes: Uint8Array, encoding?: 'utf-8' | 'utf-16le'): string | undefined
	/**
	 * Encodes well-formed text as UTF-8 bytes through the host encoder without throwing.
	 *
	 * @param text - The text to encode.
	 * @returns The UTF-8 bytes, or the `undefined` value when the `text` argument is ill-formed.
	 *
	 * @example
	 * ```ts
	 * import { HostCodec } from '@orkestrel/codec'
	 *
	 * new HostCodec().encode('hi') // Uint8Array [104, 105]
	 * ```
	 */
	encode(text: string): Uint8Array<ArrayBuffer> | undefined
}
