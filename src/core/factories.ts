import type { ContentChunkerInterface, ContentChunkerOptions } from './types.js'
import { ContentChunker } from './ContentChunker.js'

/**
 * Creates a FastCDC Gear {@link ContentChunkerInterface} with validated byte bounds.
 *
 * @param options - Optional `minSize`, `avgSize`, and `maxSize` byte bounds.
 * @returns A stateful incremental content-defined chunker.
 * @throws {RangeError} Thrown when `options` are invalid or out of order.
 *
 * @example
 * ```ts
 * import { createContentChunker } from '@orkestrel/codec'
 *
 * const chunker = createContentChunker({ minSize: 512, avgSize: 2048, maxSize: 8192 })
 * ```
 */
export function createContentChunker(options?: ContentChunkerOptions): ContentChunkerInterface {
	return new ContentChunker(options)
}
