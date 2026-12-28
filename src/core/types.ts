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

/**
 * Describes one content-defined slice produced by a Gear hash cut boundary.
 */
export interface ContentChunk {
	/** Zero-based byte offset where this chunk starts in the input stream. */
	readonly offset: number
	/** Byte length of this chunk, always positive for emitted chunks. */
	readonly length: number
	/** Unsigned 32-bit FNV-1a content digest computed over the chunk bytes. */
	readonly hash: number
}

/**
 * Configures byte-size bounds for FastCDC Gear content-defined chunk splits.
 */
export interface ContentChunkerOptions {
	/** Minimum byte length before cut evaluation starts. Defaults to `2048`. */
	readonly minSize?: number
	/** Target average byte length separating strict and loose Gear masks. Defaults to `8192`. */
	readonly avgSize?: number
	/** Maximum byte length forcing a deterministic chunk cut. Defaults to `32768`. */
	readonly maxSize?: number
}

/**
 * Splits byte streams into deterministic content-defined chunks across incremental writes.
 */
export interface ContentChunkerInterface {
	/** Minimum byte length before cut evaluation starts. */
	readonly minSize: number
	/** Target average byte length separating strict and loose Gear masks. */
	readonly avgSize: number
	/** Maximum byte length forcing a deterministic chunk cut. */
	readonly maxSize: number
	/**
	 * Feeds bytes into the chunker and returns every chunk completed by this call.
	 *
	 * @param bytes - Input byte slice to append to the active chunk state.
	 * @returns Ordered chunks completed during this write.
	 */
	push(bytes: Uint8Array): readonly ContentChunk[]
	/**
	 * Emits the final buffered tail chunk when non-empty and resets internal state for reuse.
	 *
	 * @returns A single tail chunk when bytes remain buffered, or an empty array.
	 */
	flush(): readonly ContentChunk[]
}
