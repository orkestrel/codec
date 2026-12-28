import type { ContentChunk, ContentChunkerInterface, ContentChunkerOptions } from './types.js'
import {
	CONTENT_CHUNK_FNV_OFFSET,
	CONTENT_CHUNK_FNV_PRIME,
	CONTENT_CHUNK_GEAR_TABLE,
} from './constants.js'
import { computeGearMask, resolveChunkBounds } from './helpers.js'

/**
 * Splits byte streams incrementally using a normalized dual-mask FastCDC Gear hash and unsigned
 * 32-bit FNV-1a content digests.
 *
 * @example
 * ```ts
 * import { ContentChunker } from '@orkestrel/codec'
 *
 * const chunker = new ContentChunker({ minSize: 4, avgSize: 8, maxSize: 16 })
 * const first = chunker.push(new Uint8Array(10))
 * const last = chunker.flush()
 * ```
 */
export class ContentChunker implements ContentChunkerInterface {
	readonly #minSize: number
	readonly #avgSize: number
	readonly #maxSize: number
	readonly #maskS: number
	readonly #maskL: number
	readonly #gearStart: number
	#offset: number
	#length: number
	#gear: number
	#digest: number

	/**
	 * Creates a FastCDC Gear chunker with validated positive safe-integer byte bounds.
	 *
	 * @param options - Optional `minSize`, `avgSize`, and `maxSize` byte bounds.
	 * @throws {RangeError} Thrown when `options` are invalid or out of order.
	 */
	constructor(options?: ContentChunkerOptions) {
		const bounds = resolveChunkBounds(options)
		const bits = Math.max(1, Math.min(31, Math.round(Math.log2(bounds.avgSize))))
		this.#minSize = bounds.minSize
		this.#avgSize = bounds.avgSize
		this.#maxSize = bounds.maxSize
		this.#maskS = computeGearMask(bits + 2)
		this.#maskL = computeGearMask(bits - 2)
		this.#gearStart = Math.max(0, bounds.minSize - 32)
		this.#offset = 0
		this.#length = 0
		this.#gear = 0
		this.#digest = CONTENT_CHUNK_FNV_OFFSET
	}

	/** Reads the minimum byte length before cut evaluation starts. */
	get minSize(): number {
		return this.#minSize
	}

	/** Reads the target average byte length separating strict and loose Gear masks. */
	get avgSize(): number {
		return this.#avgSize
	}

	/** Reads the maximum byte length forcing a deterministic chunk cut. */
	get maxSize(): number {
		return this.#maxSize
	}

	/**
	 * Feeds bytes into the chunker and returns every chunk completed by this call.
	 *
	 * @param bytes - Input byte slice to append to the active chunk state.
	 * @returns Ordered chunks completed during this write.
	 */
	push(bytes: Uint8Array): readonly ContentChunk[] {
		const total = bytes.length
		if (total === 0) return []
		const warmEnd = this.#minSize - 1
		const avgSize = this.#avgSize
		const maxSize = this.#maxSize
		const maskS = this.#maskS
		const maskL = this.#maskL
		const gearStart = this.#gearStart
		const out: ContentChunk[] = []
		const cursor = { pos: 0 }
		while (cursor.pos < total) {
			const length = this.#length
			if (length < gearStart) {
				const stop = cursor.pos + Math.min(total - cursor.pos, gearStart - length)
				this.#hashPrefix(bytes, cursor.pos, stop)
				cursor.pos = stop
				continue
			}
			if (length < warmEnd) {
				const stop = cursor.pos + Math.min(total - cursor.pos, warmEnd - length)
				this.#warmGear(bytes, cursor.pos, stop)
				cursor.pos = stop
				continue
			}
			const phaseLimit = length < avgSize ? avgSize : maxSize
			const mask = length < avgSize ? maskS : maskL
			const limit = Math.min(total, cursor.pos + (phaseLimit - length))
			cursor.pos = this.#scanCut(bytes, cursor.pos, limit, mask, out)
		}
		return out
	}

	/**
	 * Emits the final buffered tail chunk when non-empty and resets internal state for reuse.
	 *
	 * @returns A single tail chunk when bytes remain buffered, or an empty array.
	 */
	flush(): readonly ContentChunk[] {
		if (this.#length === 0) return []
		const chunk: ContentChunk = {
			offset: this.#offset,
			length: this.#length,
			hash: this.#digest >>> 0,
		}
		this.#offset = 0
		this.#length = 0
		this.#gear = 0
		this.#digest = CONTENT_CHUNK_FNV_OFFSET
		return [chunk]
	}

	#hashPrefix(bytes: Uint8Array, start: number, stop: number): void {
		let digest = this.#digest
		for (let pos = start; pos < stop; pos += 1) {
			digest = Math.imul(digest ^ (bytes[pos] ?? 0), CONTENT_CHUNK_FNV_PRIME) >>> 0
		}
		this.#digest = digest
		this.#length += stop - start
	}

	#warmGear(bytes: Uint8Array, start: number, stop: number): void {
		const table = CONTENT_CHUNK_GEAR_TABLE
		let digest = this.#digest
		let gear = this.#gear
		for (let pos = start; pos < stop; pos += 1) {
			const byte = bytes[pos] ?? 0
			digest = Math.imul(digest ^ byte, CONTENT_CHUNK_FNV_PRIME) >>> 0
			gear = ((gear << 1) + (table[byte] ?? 0)) >>> 0
		}
		this.#digest = digest
		this.#gear = gear
		this.#length += stop - start
	}

	#scanCut(
		bytes: Uint8Array,
		start: number,
		limit: number,
		mask: number,
		out: ContentChunk[],
	): number {
		const table = CONTENT_CHUNK_GEAR_TABLE
		const maxSize = this.#maxSize
		let digest = this.#digest
		let gear = this.#gear
		let length = this.#length
		for (let pos = start; pos < limit; pos += 1) {
			const byte = bytes[pos] ?? 0
			digest = Math.imul(digest ^ byte, CONTENT_CHUNK_FNV_PRIME) >>> 0
			gear = ((gear << 1) + (table[byte] ?? 0)) >>> 0
			length += 1
			if ((gear & mask) === 0 || length === maxSize) {
				out.push({ offset: this.#offset, length, hash: digest >>> 0 })
				this.#offset += length
				this.#length = 0
				this.#gear = 0
				this.#digest = CONTENT_CHUNK_FNV_OFFSET
				return pos + 1
			}
		}
		this.#digest = digest
		this.#gear = gear
		this.#length = length
		return limit
	}
}
