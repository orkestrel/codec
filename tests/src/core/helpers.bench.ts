import { expect, it } from 'vitest'
import { requireValue } from '@orkestrel/test'
import {
	decodeBase64,
	decodeBase64URL,
	decodeHex,
	decodeUTF8,
	encodeBase64,
	encodeBase64URL,
	encodeHex,
	encodeUTF8,
	measureBase64,
	measureBase64URL,
	measureHex,
} from '@src/core'
import {
	buildBenchBytes,
	buildBenchStrings,
	buildBenchText,
	decodeBase64Oracle,
	decodeBase64URLOracle,
	decodeHexOracle,
	decodeUTF8Oracle,
	encodeBase64Oracle,
	encodeBase64URLOracle,
	encodeHexOracle,
	measureBase64Oracle,
	measureBase64URLOracle,
	measureHexOracle,
	RFC_BENCH_SIZE,
	UTF8_BENCH_RUNS,
	UTF8_BENCH_STRINGS,
} from '../../setup.js'

// Each row names an RFC 4648 export, the factor the campaign plan sets for it, the walk it shipped
// as in 0.0.14, and, for a decoder or measure, the encoder that spells its input.
const BASE64_BYTES = (RFC_BENCH_SIZE / 4) * 3
const HEX_BYTES = RFC_BENCH_SIZE / 2
const RFC_ENCODERS = [
	{ name: 'encodeBase64', factor: 13, ours: encodeBase64, theirs: encodeBase64Oracle },
	{ name: 'encodeBase64URL', factor: 13, ours: encodeBase64URL, theirs: encodeBase64URLOracle },
	{ name: 'encodeHex', factor: 12, ours: encodeHex, theirs: encodeHexOracle },
]
const RFC_READERS = [
	{
		name: 'decodeBase64',
		bytes: BASE64_BYTES,
		factor: 15,
		spell: encodeBase64Oracle,
		ours: decodeBase64,
		theirs: decodeBase64Oracle,
	},
	{
		name: 'decodeBase64URL',
		bytes: BASE64_BYTES,
		factor: 15,
		spell: encodeBase64URLOracle,
		ours: decodeBase64URL,
		theirs: decodeBase64URLOracle,
	},
	{
		name: 'decodeHex',
		bytes: HEX_BYTES,
		factor: 2,
		spell: encodeHexOracle,
		ours: decodeHex,
		theirs: decodeHexOracle,
	},
	{
		name: 'measureBase64',
		bytes: BASE64_BYTES,
		factor: 13,
		spell: encodeBase64Oracle,
		ours: measureBase64,
		theirs: measureBase64Oracle,
	},
	{
		name: 'measureBase64URL',
		bytes: BASE64_BYTES,
		factor: 15,
		spell: encodeBase64URLOracle,
		ours: measureBase64URL,
		theirs: measureBase64URLOracle,
	},
]
const RFC_TOKENS = [16, 32, 48]

it.for(RFC_ENCODERS)(
	'times $name at 4,000,000 bytes against the shipped walk',
	{ timeout: 600_000 },
	async (row, { bench }) => {
		const bytes = buildBenchBytes(RFC_BENCH_SIZE)
		const result = await bench.compare(
			bench('ours', () => {
				row.ours(bytes)
			}),
			bench('walk', () => {
				row.theirs(bytes)
			}),
			{ time: 2000, warmupTime: 500 },
		)
		expect(row.ours(bytes)).toBe(row.theirs(bytes))
		expect(result.get('ours')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / row.factor })
	},
)

it.for(RFC_READERS)(
	'times $name at 4,000,000 code units against the shipped walk',
	{ timeout: 600_000 },
	async (row, { bench }) => {
		const text = row.spell(buildBenchBytes(row.bytes))
		const result = await bench.compare(
			bench('ours', () => {
				row.ours(text)
			}),
			bench('walk', () => {
				row.theirs(text)
			}),
			{ time: 2000, warmupTime: 500 },
		)
		expect(text.length).toBe(RFC_BENCH_SIZE)
		expect(String(row.ours(text))).toBe(String(row.theirs(text)))
		expect(result.get('ours')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / row.factor })
	},
)

it('reports the cost of measureHex at 4,000,000 code units against the shipped walk', async ({
	bench,
}) => {
	const text = encodeHexOracle(buildBenchBytes(HEX_BYTES))
	await bench.compare(
		bench('ours', () => {
			measureHex(text)
		}),
		bench('walk', () => {
			measureHexOracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(text.length).toBe(RFC_BENCH_SIZE)
	expect(measureHex(text)).toBe(measureHexOracle(text))
}, 600_000)

it.for(RFC_ENCODERS)(
	'reports the cost of $name on short tokens beside the shipped walk',
	{ timeout: 600_000 },
	async (row, { bench }) => {
		const sizes = row.name === 'encodeHex' ? [32] : RFC_TOKENS
		const pool = buildBenchBytes(1000 * 48)
		const inputs = sizes.flatMap((size) =>
			Array.from({ length: 1000 }, (_, index) => pool.subarray(index * 48, index * 48 + size)),
		)
		await bench.compare(
			bench('ours', () => {
				for (const bytes of inputs) row.ours(bytes)
			}),
			bench('walk', () => {
				for (const bytes of inputs) row.theirs(bytes)
			}),
			{ time: 2000, warmupTime: 500 },
		)
		expect(inputs.filter((bytes) => row.ours(bytes) !== row.theirs(bytes))).toEqual([])
	},
)

it.for([
	...RFC_READERS,
	{ name: 'measureHex', spell: encodeHexOracle, ours: measureHex, theirs: measureHexOracle },
])(
	'reports the cost of $name on short texts beside the shipped walk',
	{ timeout: 600_000 },
	async (row, { bench }) => {
		const sizes = row.name.endsWith('Hex') ? [32] : RFC_TOKENS
		const pool = buildBenchBytes(1000 * 48)
		const inputs = sizes.flatMap((size) =>
			Array.from({ length: 1000 }, (_, index) =>
				row.spell(pool.subarray(index * 48, index * 48 + size)),
			),
		)
		await bench.compare(
			bench('ours', () => {
				for (const text of inputs) row.ours(text)
			}),
			bench('walk', () => {
				for (const text of inputs) row.theirs(text)
			}),
			{ time: 2000, warmupTime: 500 },
		)
		expect(inputs.filter((text) => String(row.ours(text)) !== String(row.theirs(text)))).toEqual([])
	},
)

// The cost of `decodeUTF8` on the host's strict decoder beside the walk it shipped in codec 0.0.12,
// which `decodeUTF8Oracle` keeps. Every input is encoded before the timed region. The bars are the
// targets the change was kept on: 20 times faster on the mixed 2 MB text and twice as fast on the
// short texts a model load decodes. A refusal is reported with no bar, because the host throws where
// the walk returned. Run it with `npm run test:bench`.

it('decodes a mixed 2 MB text at least 20 times faster than the shipped walk', async ({
	bench,
}) => {
	const bytes = requireValue(encodeUTF8(buildBenchText(UTF8_BENCH_RUNS, 0x2a2a2a2a)))
	const result = await bench.compare(
		bench('host', () => {
			decodeUTF8(bytes)
		}),
		bench('walk', () => {
			decodeUTF8Oracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(result.get('host')).toBeFasterThan(result.get('walk'), { delta: 0.95 })
}, 600_000)

it('decodes short texts at least twice as fast as the shipped walk', async ({ bench }) => {
	const inputs = buildBenchStrings(UTF8_BENCH_STRINGS, 0x51515151).map((text) =>
		requireValue(encodeUTF8(text)),
	)
	const result = await bench.compare(
		bench('host', () => {
			for (const bytes of inputs) decodeUTF8(bytes)
		}),
		bench('walk', () => {
			for (const bytes of inputs) decodeUTF8Oracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(result.get('host')).toBeFasterThan(result.get('walk'), { delta: 0.5 })
}, 600_000)

it('reports the cost of a refusal at the first byte and at the last', async ({ bench }) => {
	const text = requireValue(encodeUTF8(buildBenchText(UTF8_BENCH_RUNS, 0x2a2a2a2a)))
	const first = Uint8Array.from(text, (byte, index) => (index === 0 ? 0xff : byte))
	const last = Uint8Array.from(text, (byte, index) => (index === text.length - 1 ? 0xff : byte))
	await bench.compare(
		bench('host at the first byte', () => {
			decodeUTF8(first)
		}),
		bench('walk at the first byte', () => {
			decodeUTF8Oracle(first)
		}),
		bench('host at the last byte', () => {
			decodeUTF8(last)
		}),
		bench('walk at the last byte', () => {
			decodeUTF8Oracle(last)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(decodeUTF8(first)).toBeUndefined()
	expect(decodeUTF8(last)).toBeUndefined()
}, 600_000)
