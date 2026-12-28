import { seededRandom } from '@orkestrel/contract'
import {
	CONTENT_CHUNK_AVG_SIZE,
	CONTENT_CHUNK_GEAR_TABLE,
	CONTENT_CHUNK_MAX_SIZE,
	CONTENT_CHUNK_MIN_SIZE,
	ContentChunker,
	chunkBytes,
	computeGearMask,
	createContentChunker,
	isContentChunkerOptions,
	refuseChunkOption,
	resolveChunkBounds,
} from '@src/core'
import { createHostileValues } from '@orkestrel/test'
import { describe, expect, it } from 'vitest'

describe('ContentChunker', () => {
	it('keeps at least 90 percent of downstream chunks identical after a 32-byte prefix insert', () => {
		const size = 512 * 1024
		const nextOriginal = seededRandom(0x13579bdf)
		const original = Uint8Array.from({ length: size }, () => Math.floor(nextOriginal() * 256))
		const nextPrefix = seededRandom(0x2468ace1)
		const prefix = Uint8Array.from({ length: 32 }, () => Math.floor(nextPrefix() * 256))
		const shifted = new Uint8Array(prefix.length + original.length)
		shifted.set(prefix, 0)
		shifted.set(original, prefix.length)

		const baseChunks = chunkBytes(original)
		const shiftedChunks = chunkBytes(shifted)
		const baseSet = new Set(
			baseChunks.map((chunk) => `${String(chunk.length)}:${String(chunk.hash)}`),
		)
		const retained = shiftedChunks.filter((chunk) =>
			baseSet.has(`${String(chunk.length)}:${String(chunk.hash)}`),
		).length
		const survival = retained / Math.max(1, baseChunks.length - 1)

		// Control: fixed-size chunks matching avgSize shift every boundary and share zero byte slices.
		const fixedStep = CONTENT_CHUNK_AVG_SIZE
		const fixedBase = new Set<string>()
		for (let offset = 0; offset + fixedStep <= original.length; offset += fixedStep) {
			fixedBase.add(Array.from(original.subarray(offset, offset + 16)).join(','))
		}
		let fixedRetained = 0
		for (let offset = 0; offset + fixedStep <= shifted.length; offset += fixedStep) {
			fixedRetained += Number(
				fixedBase.has(Array.from(shifted.subarray(offset, offset + 16)).join(',')),
			)
		}

		expect(baseChunks.length).toBeGreaterThan(20)
		expect(fixedRetained).toBe(0)
		expect(survival).toBeGreaterThanOrEqual(0.9)
		expect(baseChunks.reduce((sum, item) => sum + item.length, 0)).toBe(original.length)
		expect(shiftedChunks.reduce((sum, item) => sum + item.length, 0)).toBe(shifted.length)
		for (let index = 0; index < baseChunks.length - 1; index += 1) {
			const chunk = baseChunks[index]
			expect(chunk?.length).toBeGreaterThanOrEqual(CONTENT_CHUNK_MIN_SIZE)
			expect(chunk?.length).toBeLessThanOrEqual(CONTENT_CHUNK_MAX_SIZE)
		}
	})

	it('matches one-shot chunkBytes across arbitrary streaming push splits and resets on flush', () => {
		const nextByte = seededRandom(0x9e3779b9)
		const data = Uint8Array.from({ length: 64 * 1024 }, () => Math.floor(nextByte() * 256))
		const options = { minSize: 256, avgSize: 1024, maxSize: 4096 }
		const oneShot = chunkBytes(data, options)

		const chunker = createContentChunker(options)
		const streamed = []
		const steps = [1, 7, 31, 64, 255, 256, 513, 1024, 3000]
		const state = { cursor: 0, stepIndex: 0 }
		while (state.cursor < data.length) {
			const width = steps[state.stepIndex % steps.length] ?? 1
			const slice = data.subarray(state.cursor, Math.min(data.length, state.cursor + width))
			streamed.push(...chunker.push(slice))
			state.cursor += slice.length
			state.stepIndex += 1
		}
		streamed.push(...chunker.flush())

		expect(chunker.minSize).toBe(256)
		expect(chunker.avgSize).toBe(1024)
		expect(chunker.maxSize).toBe(4096)
		expect(streamed).toStrictEqual(oneShot)
		expect(chunker.flush()).toStrictEqual([])
		expect(chunker.push(new Uint8Array([]))).toStrictEqual([])
		// Reusing after flush restarts offset cleanly at 0.
		const replay = [...chunker.push(data), ...chunker.flush()]
		expect(replay).toStrictEqual(oneShot)
	})

	it('chunks empty, sub-minSize, and uniform over-maxSize buffers', () => {
		expect(chunkBytes(new Uint8Array([]))).toStrictEqual([])

		const nextSmall = seededRandom(0x11223344)
		const small = Uint8Array.from({ length: 500 }, () => Math.floor(nextSmall() * 256))
		const smallChunks = chunkBytes(small)
		expect(smallChunks).toHaveLength(1)
		expect(smallChunks[0]?.offset).toBe(0)
		expect(smallChunks[0]?.length).toBe(500)

		const forced = new Uint8Array(100).fill(0)
		const boundedChunks = chunkBytes(forced, { minSize: 16, avgSize: 24, maxSize: 32 })
		expect(boundedChunks.reduce((sum, item) => sum + item.length, 0)).toBe(100)
		for (const chunk of boundedChunks.slice(0, -1)) {
			expect(chunk.length).toBeGreaterThanOrEqual(16)
			expect(chunk.length).toBeLessThanOrEqual(32)
		}

		const exactMax = chunkBytes(forced, { minSize: 32, avgSize: 32, maxSize: 32 })
		expect(exactMax.map((item) => item.length)).toStrictEqual([32, 32, 32, 4])
		expect(exactMax.map((item) => item.offset)).toStrictEqual([0, 32, 64, 96])
	})

	it('validates bounds, guards hostile option values, and exposes deterministic Gear table and masks', () => {
		expect(CONTENT_CHUNK_GEAR_TABLE).toHaveLength(256)
		expect(new Set(CONTENT_CHUNK_GEAR_TABLE).size).toBe(256)
		expect(computeGearMask(0)).toBe(0x80000000)
		expect(computeGearMask(4)).toBe(0xf0000000)
		expect(computeGearMask(32)).toBe(0xfffffffe)
		expect(resolveChunkBounds()).toStrictEqual({
			minSize: CONTENT_CHUNK_MIN_SIZE,
			avgSize: CONTENT_CHUNK_AVG_SIZE,
			maxSize: CONTENT_CHUNK_MAX_SIZE,
		})
		expect(() => refuseChunkOption({ reason: 'record', path: [], received: 42 })).toThrow(
			RangeError,
		)

		expect(isContentChunkerOptions({ minSize: 1, avgSize: 1, maxSize: 1 })).toBe(true)
		expect(isContentChunkerOptions({ minSize: 0 })).toBe(false)
		expect(isContentChunkerOptions({ minSize: -0 })).toBe(false)
		expect(isContentChunkerOptions({ minSize: 1.5 })).toBe(false)
		expect(isContentChunkerOptions({ minSize: 10_000 })).toBe(false)
		expect(isContentChunkerOptions({ maxSize: 1024 })).toBe(false)
		expect(isContentChunkerOptions({ extra: 1 })).toBe(false)

		expect(() => new ContentChunker({ minSize: 4096, avgSize: 2048, maxSize: 8192 })).toThrow(
			RangeError,
		)
		expect(() => new ContentChunker({ minSize: 1024, avgSize: 8192, maxSize: 4096 })).toThrow(
			RangeError,
		)

		for (const hostile of createHostileValues()) {
			expect(typeof isContentChunkerOptions(hostile)).toBe('boolean')
		}
	})

	it('sustains high throughput on a 1 MB buffer', () => {
		const nextByte = seededRandom(0xdeadbeef)
		const payload = Uint8Array.from({ length: 1024 * 1024 }, () => Math.floor(nextByte() * 256))
		chunkBytes(payload)
		const runs = 10
		const started = performance.now()
		for (let run = 0; run < runs; run += 1) {
			const chunks = chunkBytes(payload)
			expect(chunks.length).toBeGreaterThan(20)
		}
		const elapsedSec = (performance.now() - started) / 1000
		const mbPerSec = runs / Math.max(0.0001, elapsedSec)
		expect(mbPerSec).toBeGreaterThan(50)
	})
})
