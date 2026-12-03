import { expect, it } from 'vitest'
import { requireValue } from '@orkestrel/test'
import {
	decodeBase64,
	decodeBase64URL,
	decodeHex,
	decodeLatin1,
	decodeUTF16LE,
	decodeUTF8,
	decodeWindows1252,
	encodeBase64,
	encodeBase64URL,
	encodeHex,
	encodeLatin1,
	encodeUTF16LE,
	encodeUTF8,
	encodeWindows1252,
	measureBase64,
	measureBase64URL,
	measureHex,
} from '@src/core'
import {
	buildBenchBytes,
	buildBenchStrings,
	buildBenchText,
	buildCharsetBytes,
	buildShortBytes,
	CHARSET_BENCH_SIZE,
	CHARSET_SHORT_COUNT,
	decodeBase64Oracle,
	decodeBase64URLOracle,
	decodeHexOracle,
	decodeLatin1Oracle,
	decodeUTF16LEOracle,
	decodeUTF8Oracle,
	decodeWindows1252Oracle,
	encodeBase64Oracle,
	encodeBase64URLOracle,
	encodeHexOracle,
	encodeLatin1Oracle,
	encodeUTF16LEOracle,
	encodeUTF8Oracle,
	encodeWindows1252Oracle,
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

// The charset faces at CHARSET_BENCH_SIZE bytes or code units against the walks they shipped in
// codec 0.0.14, each held to its factor F by `delta` = 1 - 1 / F where a warmed run reaches F; the
// two encoders whose factor only a fresh process reaches assert faster, and the plan's interleaved
// reading carries their factor. The short-input cases assert equal answers and no speed bar.

it('encodes 4,000,000 UTF-8 code units at least 21 times faster than the shipped walk', async ({
	bench,
}) => {
	const text = buildBenchText(300_000, 0x43533031).slice(0, CHARSET_BENCH_SIZE).toWellFormed()
	const result = await bench.compare(
		bench('rewrite', () => {
			encodeUTF8(text)
		}),
		bench('walk', () => {
			encodeUTF8Oracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(text).toHaveLength(CHARSET_BENCH_SIZE)
	expect(encodeUTF8(text)?.toString()).toBe(encodeUTF8Oracle(text)?.toString())
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / 21 })
}, 600_000)

it('encodes 4,000,000 Latin-1 code units faster than the shipped walk', async ({ bench }) => {
	const text = decodeLatin1Oracle(buildCharsetBytes(CHARSET_BENCH_SIZE, 0x43533032))
	const result = await bench.compare(
		bench('rewrite', () => {
			encodeLatin1(text)
		}),
		bench('walk', () => {
			encodeLatin1Oracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(encodeLatin1(text)?.toString()).toBe(encodeLatin1Oracle(text)?.toString())
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'))
}, 600_000)

it('decodes 4,000,000 Latin-1 bytes at least 10 times faster than the shipped walk', async ({
	bench,
}) => {
	const bytes = buildCharsetBytes(CHARSET_BENCH_SIZE, 0x43533033)
	const result = await bench.compare(
		bench('rewrite', () => {
			decodeLatin1(bytes)
		}),
		bench('walk', () => {
			decodeLatin1Oracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(decodeLatin1(bytes)).toBe(decodeLatin1Oracle(bytes))
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / 10 })
}, 600_000)

it('encodes 4,000,000 Windows-1252 code units faster than the shipped walk', async ({ bench }) => {
	const text = requireValue(
		decodeWindows1252Oracle(buildCharsetBytes(CHARSET_BENCH_SIZE, 0x43533034)),
	)
	const result = await bench.compare(
		bench('rewrite', () => {
			encodeWindows1252(text)
		}),
		bench('walk', () => {
			encodeWindows1252Oracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(encodeWindows1252(text)?.toString()).toBe(encodeWindows1252Oracle(text)?.toString())
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'))
}, 600_000)

it('decodes 4,000,000 Windows-1252 bytes at least 4 times faster than the shipped walk', async ({
	bench,
}) => {
	const bytes = buildCharsetBytes(CHARSET_BENCH_SIZE, 0x43533035)
	const result = await bench.compare(
		bench('rewrite', () => {
			decodeWindows1252(bytes)
		}),
		bench('walk', () => {
			decodeWindows1252Oracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(decodeWindows1252(bytes)).toBe(decodeWindows1252Oracle(bytes))
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / 4 })
}, 600_000)

it('encodes 4,000,000 UTF-16LE code units at least 6 times faster than the shipped walk', async ({
	bench,
}) => {
	const text = buildBenchText(300_000, 0x43533036).slice(0, CHARSET_BENCH_SIZE).toWellFormed()
	const result = await bench.compare(
		bench('rewrite', () => {
			encodeUTF16LE(text)
		}),
		bench('walk', () => {
			encodeUTF16LEOracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(encodeUTF16LE(text)?.toString()).toBe(encodeUTF16LEOracle(text)?.toString())
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / 6 })
}, 600_000)

it('decodes 4,000,000 UTF-16LE bytes at least 58 times faster than the shipped walk', async ({
	bench,
}) => {
	const text = buildBenchText(300_000, 0x43533037)
		.slice(0, CHARSET_BENCH_SIZE / 2)
		.toWellFormed()
	const bytes = requireValue(encodeUTF16LEOracle(text))
	const result = await bench.compare(
		bench('rewrite', () => {
			decodeUTF16LE(bytes)
		}),
		bench('walk', () => {
			decodeUTF16LEOracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(bytes).toHaveLength(CHARSET_BENCH_SIZE)
	expect(decodeUTF16LE(bytes)).toBe(decodeUTF16LEOracle(bytes))
	expect(result.get('rewrite')).toBeFasterThan(result.get('walk'), { delta: 1 - 1 / 58 })
}, 600_000)

it('encodes short UTF-8 texts the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const texts = buildShortBytes(CHARSET_SHORT_COUNT, 0x43533038).map((bytes) =>
		requireValue(decodeWindows1252Oracle(bytes)),
	)
	await bench.compare(
		bench('rewrite', () => {
			for (const text of texts) encodeUTF8(text)
		}),
		bench('walk', () => {
			for (const text of texts) encodeUTF8Oracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(
		texts.filter((text) => encodeUTF8(text)?.toString() !== encodeUTF8Oracle(text)?.toString()),
	).toEqual([])
}, 600_000)

it('encodes short Latin-1 texts the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const texts = buildShortBytes(CHARSET_SHORT_COUNT, 0x43533039).map((bytes) =>
		decodeLatin1Oracle(bytes),
	)
	await bench.compare(
		bench('rewrite', () => {
			for (const text of texts) encodeLatin1(text)
		}),
		bench('walk', () => {
			for (const text of texts) encodeLatin1Oracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(
		texts.filter((text) => encodeLatin1(text)?.toString() !== encodeLatin1Oracle(text)?.toString()),
	).toEqual([])
}, 600_000)

it('decodes short Latin-1 buffers the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const inputs = buildShortBytes(CHARSET_SHORT_COUNT, 0x4353303a)
	await bench.compare(
		bench('rewrite', () => {
			for (const bytes of inputs) decodeLatin1(bytes)
		}),
		bench('walk', () => {
			for (const bytes of inputs) decodeLatin1Oracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(inputs.filter((bytes) => decodeLatin1(bytes) !== decodeLatin1Oracle(bytes))).toEqual([])
}, 600_000)

it('encodes short Windows-1252 texts the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const texts = buildShortBytes(CHARSET_SHORT_COUNT, 0x4353303b).map((bytes) =>
		requireValue(decodeWindows1252Oracle(bytes)),
	)
	await bench.compare(
		bench('rewrite', () => {
			for (const text of texts) encodeWindows1252(text)
		}),
		bench('walk', () => {
			for (const text of texts) encodeWindows1252Oracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(
		texts.filter(
			(text) => encodeWindows1252(text)?.toString() !== encodeWindows1252Oracle(text)?.toString(),
		),
	).toEqual([])
}, 600_000)

it('decodes short Windows-1252 buffers the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const inputs = buildShortBytes(CHARSET_SHORT_COUNT, 0x4353303c)
	await bench.compare(
		bench('rewrite', () => {
			for (const bytes of inputs) decodeWindows1252(bytes)
		}),
		bench('walk', () => {
			for (const bytes of inputs) decodeWindows1252Oracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(
		inputs.filter((bytes) => decodeWindows1252(bytes) !== decodeWindows1252Oracle(bytes)),
	).toEqual([])
}, 600_000)

it('encodes short UTF-16LE texts the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const texts = buildShortBytes(CHARSET_SHORT_COUNT, 0x4353303d).map((bytes) =>
		requireValue(decodeWindows1252Oracle(bytes)),
	)
	await bench.compare(
		bench('rewrite', () => {
			for (const text of texts) encodeUTF16LE(text)
		}),
		bench('walk', () => {
			for (const text of texts) encodeUTF16LEOracle(text)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(
		texts.filter(
			(text) => encodeUTF16LE(text)?.toString() !== encodeUTF16LEOracle(text)?.toString(),
		),
	).toEqual([])
}, 600_000)

it('decodes short UTF-16LE buffers the way the shipped walk does, reporting its ratio', async ({
	bench,
}) => {
	const inputs = buildShortBytes(CHARSET_SHORT_COUNT, 0x4353303e).map((bytes) =>
		requireValue(encodeUTF16LEOracle(requireValue(decodeWindows1252Oracle(bytes)))),
	)
	await bench.compare(
		bench('rewrite', () => {
			for (const bytes of inputs) decodeUTF16LE(bytes)
		}),
		bench('walk', () => {
			for (const bytes of inputs) decodeUTF16LEOracle(bytes)
		}),
		{ time: 2000, warmupTime: 500 },
	)
	expect(inputs.filter((bytes) => decodeUTF16LE(bytes) !== decodeUTF16LEOracle(bytes))).toEqual([])
}, 600_000)
