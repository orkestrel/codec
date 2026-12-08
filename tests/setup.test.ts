import {
	buildBenchBytes,
	buildBenchStrings,
	buildBenchText,
	buildCharsetBytes,
	buildShortBytes,
	CHARSET_BENCH_SIZE,
	CHARSET_SHORT_COUNT,
	drawDefinedByte,
	RFC_BENCH_SIZE,
	WINDOWS_1252_UNDEFINED,
	buildCodecTexts,
	buildRandomBytes,
	buildUTF16LEMutants,
	buildUTF8Mutants,
	buildUTF8Texts,
	MEASURE_MUTANTS,
	createEmptiedViews,
	createShrinkingBytes,
	createIteratedBytes,
	createThrowingBytes,
	drawBenchRun,
	drawCodePoint,
	mutateBytes,
	mutateUnits,
	ShrinkingCopy,
	SlicelessBytes,
	UTF16LE_EDGE_UNITS,
	UTF16LE_MUTANTS,
	UTF8_BANDS,
	UTF8_BENCH_RANGES,
	UTF8_BOM_PERIOD,
	UTF8_EDGE_BYTES,
	UTF8_SEEDED_TEXTS,
	UTF8_TEXT_LIMIT,
	decodeLatin1Oracle,
	decodeUTF16LEOracle,
	decodeUTF8Oracle,
	decodeBase64Oracle,
	decodeBase64URLOracle,
	decodeHexOracle,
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
	measureUTF8Oracle,
	HEX_NIBBLES,
	HEX_OCTETS,
	OCTETS,
	RFC_STANDARD,
	RFC_STANDARD_SEXTETS,
	RFC_URL,
	SEXTETS,
	VECTORS,
	WIDE_FRAMES,
	WIDE_TEXTS,
} from './setup.js'
import { describe, expect, it } from 'vitest'

describe('setup tables', () => {
	it('builds distinct prefixes in digit order without splitting astral characters', () => {
		expect(buildCodecTexts(['a', 'b'], 2)).toEqual(['', 'a', 'aa', 'b', 'ba', 'ab', 'bb'])
		expect(buildCodecTexts(['\u{10000}', 'a'], 1)).toEqual(['', '\u{10000}', 'a'])
		expect(buildCodecTexts(['a', 'a'], 2)).toEqual(['', 'a', 'aa'])
		expect(buildCodecTexts(['a'], 0)).toEqual([''])
		expect(buildCodecTexts([], 2)).toEqual([''])
	})

	it('carries distinct RFC alphabets with their face-specific suffixes', () => {
		expect(RFC_STANDARD).toHaveLength(64)
		expect(new Set(RFC_STANDARD).size).toBe(64)
		expect(RFC_URL).toHaveLength(64)
		expect(new Set(RFC_URL).size).toBe(64)
		expect(RFC_STANDARD.slice(0, 62)).toBe(
			'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
		)
		expect(RFC_URL.slice(0, 62)).toBe(RFC_STANDARD.slice(0, 62))
		expect(RFC_STANDARD.slice(62)).toBe('+/')
		expect(RFC_URL.slice(62)).toBe('-_')
	})

	it('carries every octet in numeric order', () => {
		expect(OCTETS).toHaveLength(256)
		for (const [index, byte] of OCTETS.entries()) expect(byte).toBe(index)
	})

	it('carries every sextet in numeric order', () => {
		expect(SEXTETS).toHaveLength(64)
		for (const [index, sextet] of SEXTETS.entries()) expect(sextet).toBe(index)
	})

	it('carries lowercase hex pairs that parse to their octet indices', () => {
		expect(HEX_OCTETS).toHaveLength(256)
		for (const [index, text] of HEX_OCTETS.entries()) {
			expect(text).toMatch(/^[0-9a-f]{2}$/u)
			expect(Number.parseInt(text, 16)).toBe(index)
		}
	})

	it('reads each alphabet character back to its index', () => {
		expect(Object.keys(RFC_STANDARD_SEXTETS)).toHaveLength(64)
		expect(Object.keys(HEX_NIBBLES)).toHaveLength(16)
		for (const [index, character] of Array.from(RFC_STANDARD).entries()) {
			expect(RFC_STANDARD_SEXTETS[character]).toBe(index)
		}
		for (const [index, character] of Array.from('0123456789abcdef').entries()) {
			expect(HEX_NIBBLES[character]).toBe(index)
		}
		expect(HEX_NIBBLES['A']).toBeUndefined()
		expect(RFC_STANDARD_SEXTETS['-']).toBeUndefined()
	})

	it('carries every masked alphabet code unit at each position of a framed group', () => {
		const texts = new Set(WIDE_TEXTS)
		const missing = Array.from(new Set(RFC_STANDARD + RFC_URL)).flatMap((character) =>
			Array.from(
				{ length: 0xff },
				(_, index) => (index + 1) * 0x100 + character.charCodeAt(0),
			).flatMap((unit) =>
				Array.from({ length: 4 }, (_position, position) => ({
					unit,
					position,
					text: '0000'.slice(0, position) + String.fromCharCode(unit) + '0000'.slice(position + 1),
				}))
					.flatMap((row) => [row.text, `${row.text}0000`, `0000${row.text}`])
					.filter((text) => !texts.has(text)),
			),
		)

		expect(missing).toEqual([])
		expect(texts.size).toBe(WIDE_TEXTS.length)
		expect(texts.has('0000')).toBe(false)
		expect(
			WIDE_TEXTS.every((text) => Array.from(text).some((character) => character > '\u007f')),
		).toBe(true)
	})

	it('frames a wide code unit in a final group, a loop group, and each url tail', () => {
		expect(WIDE_FRAMES).toEqual([
			['', '0000', ''],
			['', '0000', '0000'],
			['0000', '0000', ''],
			['0000', 'AA', ''],
			['0000', '000', ''],
		])
		expect(WIDE_TEXTS).toContain('0000ŁA')
		expect(WIDE_TEXTS).toContain('0000000İ')
	})

	it('carries Base64 vector spellings that the platform decodes to their bytes', () => {
		expect(VECTORS.length).toBeGreaterThan(0)
		for (const vector of VECTORS) {
			expect(Array.from(atob(vector.standard), (character) => character.charCodeAt(0))).toEqual(
				vector.bytes,
			)
			expect(
				Array.from(atob(vector.url.replaceAll('-', '+').replaceAll('_', '/')), (character) =>
					character.charCodeAt(0),
				),
			).toEqual(vector.bytes)
		}
	})
})

describe('setup oracles', () => {
	it('decodes UTF-8 widths and preserves a leading BOM', () => {
		expect(
			decodeUTF8Oracle(
				new Uint8Array([
					0xef, 0xbb, 0xbf, 0x41, 0xc2, 0xa2, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80,
				]),
			),
		).toBe('\ufeffA\u00a2\u20ac\u{1f600}')
	})

	it('reports ill-formed UTF-8 as undefined', () => {
		const bytes = new Uint8Array([0xc0, 0x80])
		expect(() => new TextDecoder('utf-8', { fatal: true }).decode(bytes)).toThrow(TypeError)
		expect(decodeUTF8Oracle(bytes)).toBeUndefined()
	})

	it('decodes UTF-16LE code units and surrogate pairs while preserving a leading BOM', () => {
		expect(
			decodeUTF16LEOracle(
				new Uint8Array([0xff, 0xfe, 0x41, 0x00, 0xac, 0x20, 0x3d, 0xd8, 0x00, 0xde]),
			),
		).toBe('\ufeffA\u20ac\u{1f600}')
	})

	it('reports an incomplete UTF-16LE code unit as undefined', () => {
		const bytes = new Uint8Array([0x41])
		expect(() => new TextDecoder('utf-16le', { fatal: true }).decode(bytes)).toThrow(TypeError)
		expect(decodeUTF16LEOracle(bytes)).toBeUndefined()
	})

	it('reports an unpaired UTF-16LE surrogate as undefined', () => {
		const bytes = new Uint8Array([0x00, 0xd8])
		expect(() => new TextDecoder('utf-16le', { fatal: true }).decode(bytes)).toThrow(TypeError)
		expect(decodeUTF16LEOracle(bytes)).toBeUndefined()
	})

	it('encodes UTF-8 widths and a leading BOM to handwritten bytes', () => {
		expect(encodeUTF8Oracle('\ufeffA\u00a2\u20ac\u{1f600}')).toEqual(
			new Uint8Array([
				0xef, 0xbb, 0xbf, 0x41, 0xc2, 0xa2, 0xe2, 0x82, 0xac, 0xf0, 0x9f, 0x98, 0x80,
			]),
		)
	})

	it('refuses a lone surrogate where the platform encoder writes U+FFFD', () => {
		expect(encodeUTF8Oracle('\ud800')).toBeUndefined()
		expect(encodeUTF8Oracle('a\udc00')).toBeUndefined()
		expect(new TextEncoder().encode('\ud800')).toEqual(new Uint8Array([0xef, 0xbf, 0xbd]))
	})

	it('encodes ISO-8859-1 as the identity and refuses a code unit past 0xFF', () => {
		expect(encodeLatin1Oracle('hé\u0080')).toEqual(new Uint8Array([0x68, 0xe9, 0x80]))
		expect(encodeLatin1Oracle('Ā')).toBeUndefined()
		expect(encodeLatin1Oracle('')).toEqual(new Uint8Array())
	})

	it('decodes ISO-8859-1 as the identity, U+0080 for 0x80', () => {
		expect(decodeLatin1Oracle(new Uint8Array([0x68, 0xe9, 0x80]))).toBe('hé\u0080')
		expect(decodeLatin1Oracle(new Uint8Array())).toBe('')
	})

	it('encodes Windows-1252 through the high table and refuses a C1 control', () => {
		expect(encodeWindows1252Oracle('€Ÿaÿ')).toEqual(new Uint8Array([0x80, 0x9f, 0x61, 0xff]))
		expect(encodeWindows1252Oracle('\u0081')).toBeUndefined()
		expect(encodeWindows1252Oracle('Ā')).toBeUndefined()
	})

	it('decodes Windows-1252 through the high table and refuses an undefined slot', () => {
		expect(decodeWindows1252Oracle(new Uint8Array([0x80, 0x9f, 0x61, 0xff]))).toBe('€Ÿaÿ')
		expect(decodeWindows1252Oracle(new Uint8Array([0x61, 0x81]))).toBeUndefined()
		expect(decodeWindows1252Oracle(new Uint8Array())).toBe('')
	})

	it('encodes UTF-16LE low byte first and refuses an unpaired surrogate', () => {
		expect(encodeUTF16LEOracle('h€\u{1f600}')).toEqual(
			new Uint8Array([0x68, 0x00, 0xac, 0x20, 0x3d, 0xd8, 0x00, 0xde]),
		)
		expect(encodeUTF16LEOracle('\ud800')).toBeUndefined()
		expect(encodeUTF16LEOracle('')).toEqual(new Uint8Array())
	})

	it('builds bytes whose iterator getter throws while their indices hold', () => {
		const bytes = createThrowingBytes([0xab, 0xcd])

		expect(() => [...bytes]).toThrow('iterator reached')
		expect(bytes[0]).toBe(0xab)
		expect(bytes[1]).toBe(0xcd)
		expect(bytes).toHaveLength(2)
	})

	it('measures UTF-8 widths and refuses a lone surrogate', () => {
		expect(measureUTF8Oracle('A¢€\u{1f600}')).toBe(10)
		expect(measureUTF8Oracle('')).toBe(0)
		expect(measureUTF8Oracle('\udc00')).toBeUndefined()
	})

	it('measures lowercase hex and refuses odd and uppercase text', () => {
		expect(measureHexOracle('00ff')).toBe(2)
		expect(measureHexOracle('0')).toBeUndefined()
		expect(measureHexOracle('FF')).toBeUndefined()
		expect(measureHexOracle('')).toBe(0)
	})

	it('measures canonical Base64 and refuses a nonzero unused bit', () => {
		expect(measureBase64Oracle('aGk=')).toBe(2)
		expect(measureBase64Oracle('aQ==')).toBe(1)
		expect(measureBase64Oracle('aa==')).toBeUndefined()
		expect(measureBase64Oracle('aGk')).toBeUndefined()
	})

	it('builds bytes whose iterator yields other values than their indices hold', () => {
		const bytes = createIteratedBytes([0xab, 0xcd], [0x01])

		expect([...bytes]).toEqual([0x01])
		expect(bytes[0]).toBe(0xab)
		expect(bytes[1]).toBe(0xcd)
		expect(bytes).toHaveLength(2)
	})

	it('encodes bytes as lowercase hex digit pairs', () => {
		expect(encodeHexOracle(new Uint8Array([0x00, 0x0f, 0xab, 0xff]))).toBe('000fabff')
		expect(encodeHexOracle(new Uint8Array())).toBe('')
	})

	it('encodes and decodes every named vector through the Base64 oracles', () => {
		for (const vector of VECTORS) {
			const bytes = new Uint8Array(vector.bytes)

			expect(encodeBase64Oracle(bytes), `${vector.name}`).toBe(vector.standard)
			expect(encodeBase64URLOracle(bytes), `${vector.name}`).toBe(vector.url)
			expect(decodeBase64Oracle(vector.standard), `${vector.name}`).toStrictEqual(bytes)
			expect(decodeBase64URLOracle(vector.url), `${vector.name}`).toStrictEqual(bytes)
			expect(measureBase64URLOracle(vector.url), `${vector.name}`).toBe(vector.bytes.length)
		}
	})

	it('refuses the other face and a nonzero unused bit through the Base64 decode oracles', () => {
		expect(decodeBase64Oracle('aa==')).toBeUndefined()
		expect(decodeBase64Oracle('-_-_')).toBeUndefined()
		expect(decodeBase64Oracle('aGk')).toBeUndefined()
		expect(decodeBase64URLOracle('+/+/')).toBeUndefined()
		expect(decodeBase64URLOracle('aGk=')).toBeUndefined()
		expect(decodeBase64URLOracle('aa')).toBeUndefined()
		expect(decodeBase64URLOracle('AQIDB')).toBeUndefined()
		expect(measureBase64URLOracle('aGk=')).toBeUndefined()
		expect(measureBase64URLOracle('aa')).toBeUndefined()
		expect(measureBase64URLOracle('-_-_')).toBe(3)
	})

	it('decodes lowercase hex and refuses odd, uppercase, and prefixed text', () => {
		expect(decodeHexOracle('00ff')).toStrictEqual(new Uint8Array([0x00, 0xff]))
		expect(decodeHexOracle('')).toStrictEqual(new Uint8Array())
		expect(decodeHexOracle('AB')).toBeUndefined()
		expect(decodeHexOracle('a')).toBeUndefined()
		expect(decodeHexOracle('0x')).toBeUndefined()
	})

	it('returns empty results for empty oracle inputs', () => {
		expect(decodeUTF8Oracle(new Uint8Array())).toBe('')
		expect(decodeUTF16LEOracle(new Uint8Array())).toBe('')
		expect(encodeUTF8Oracle('')).toEqual(new Uint8Array())
	})
})

describe('setup generators', () => {
	it('carries a deduplicated mutant population reaching past four characters', () => {
		expect(MEASURE_MUTANTS.length).toBeGreaterThan(72)
		expect(new Set(MEASURE_MUTANTS).size).toBe(MEASURE_MUTANTS.length)
		expect(Math.max(...MEASURE_MUTANTS.map((text) => text.length))).toBeGreaterThan(4)
		expect(MEASURE_MUTANTS).toContain('AA==')
		expect(MEASURE_MUTANTS).toContain('AA')
		expect(MEASURE_MUTANTS).toContain('00')
	})

	it('draws a code point inside the band the selector names, or a boundary point', () => {
		expect(drawCodePoint(0, 0x41)).toBe(0x41)
		expect(drawCodePoint(1, 0)).toBe(0x80)
		expect(drawCodePoint(2, 0xd7ff - 0x800)).toBe(0xd7ff)
		expect(drawCodePoint(3, 0)).toBe(0xe000)
		expect(drawCodePoint(4, 0xfffff)).toBe(0x10ffff)
		expect(drawCodePoint(UTF8_BANDS.length, 0)).toBe(0x0000)
	})

	it('draws well-formed texts within the limit, opening every period with a BOM', () => {
		const texts = buildUTF8Texts(7, 64)

		expect(texts).toHaveLength(64)
		expect(texts).toEqual(buildUTF8Texts(7, 64))
		expect(texts.every((text) => text.isWellFormed())).toBe(true)
		expect(texts.every((text) => Array.from(text).length <= UTF8_TEXT_LIMIT + 1)).toBe(true)
		expect(
			texts
				.filter((_, index) => index % UTF8_BOM_PERIOD === 0)
				.every((text) => text.startsWith(String.fromCodePoint(0xfeff))),
		).toBe(true)
	})

	it('applies a substitution, an insertion, a deletion, or a truncation', () => {
		const base = new Uint8Array([0x61, 0x62, 0x63])

		expect(mutateBytes(base, 0, 1, 1, 0x7a)).toEqual(new Uint8Array([0x61, 0x7a, 0x63]))
		expect(mutateBytes(base, 1, 1, 1, 0x7a)).toEqual(new Uint8Array([0x61, 0x7a, 0x62, 0x63]))
		expect(mutateBytes(base, 2, 1, 1, 0x7a)).toEqual(new Uint8Array([0x61, 0x63]))
		expect(mutateBytes(base, 3, 1, 1, 0x7a)).toEqual(new Uint8Array([0x61]))
		expect(mutateBytes(base, 0, 0, 0, 2)).toEqual(
			new Uint8Array([UTF8_EDGE_BYTES[2] ?? -1, 0x62, 0x63]),
		)
		expect(mutateBytes(new Uint8Array(), 2, 5, 1, 0x7a)).toEqual(new Uint8Array([0x7a]))
		expect(base).toEqual(new Uint8Array([0x61, 0x62, 0x63]))
	})

	it('follows each encoded text with its mutants', () => {
		const mutants = buildUTF8Mutants(['hi', '€'], 3, 2)

		expect(mutants).toHaveLength(6)
		expect(mutants[0]).toEqual(new Uint8Array([0x68, 0x69]))
		expect(mutants[3]).toEqual(new Uint8Array([0xe2, 0x82, 0xac]))
	})

	it('applies a unit substitution, a unit insertion, or a truncation', () => {
		const base = new Uint8Array([0x61, 0x00, 0x62, 0x00])

		expect(mutateUnits(base, 0, 1, 1, 0xd800)).toEqual(new Uint8Array([0x61, 0x00, 0x00, 0xd8]))
		expect(mutateUnits(base, 1, 1, 1, 0xdc00)).toEqual(
			new Uint8Array([0x61, 0x00, 0x00, 0xdc, 0x62, 0x00]),
		)
		expect(mutateUnits(base, 2, 3, 1, 0)).toEqual(new Uint8Array([0x61, 0x00, 0x62]))
		expect(mutateUnits(base, 0, 0, 0, 3)).toEqual(new Uint8Array([0x00, 0xd8, 0x62, 0x00]))
		expect(UTF16LE_EDGE_UNITS[3]).toBe(0xd800)
		expect(mutateUnits(new Uint8Array(), 2, 5, 1, 0x7a)).toEqual(new Uint8Array([0x7a, 0x00]))
		expect(base).toEqual(new Uint8Array([0x61, 0x00, 0x62, 0x00]))
	})

	it('follows each UTF-16LE encoded text with its mutants', () => {
		const mutants = buildUTF16LEMutants(['hi', '€'], 3, 2)

		expect(mutants).toHaveLength(6)
		expect(mutants[0]).toEqual(new Uint8Array([0x68, 0x00, 0x69, 0x00]))
		expect(mutants[3]).toEqual(new Uint8Array([0xac, 0x20]))
	})

	it('reaches an unpaired lead and trail at each position, a final lead, and an odd length', () => {
		const texts = UTF16LE_MUTANTS.filter((bytes) => bytes.length % 2 === 0).map((bytes) =>
			String.fromCharCode(
				...Array.from({ length: bytes.length / 2 }, (_, unit) => {
					return (bytes[unit * 2 + 1] ?? 0) * 256 + (bytes[unit * 2] ?? 0)
				}),
			),
		)

		expect(UTF16LE_MUTANTS).toHaveLength(UTF8_SEEDED_TEXTS.length * 5)
		expect(UTF16LE_MUTANTS.filter((bytes) => bytes.length % 2 === 1).length).toBeGreaterThan(0)
		expect(
			texts.filter((text) => /^[\ud800-\udbff](?![\udc00-\udfff])/.test(text)).length,
		).toBeGreaterThan(0)
		expect(
			texts.filter((text) => /.[\ud800-\udbff](?![\udc00-\udfff])./s.test(text)).length,
		).toBeGreaterThan(0)
		expect(texts.filter((text) => /[\ud800-\udbff]$/.test(text)).length).toBeGreaterThan(0)
		expect(texts.filter((text) => /^[\udc00-\udfff]/.test(text)).length).toBeGreaterThan(0)
		expect(
			texts.filter((text) => /.(?<![\ud800-\udbff])[\udc00-\udfff]./s.test(text)).length,
		).toBeGreaterThan(0)
		expect(
			texts.filter((text) => /(?<![\ud800-\udbff])[\udc00-\udfff]$/.test(text)).length,
		).toBeGreaterThan(0)
		expect(texts.filter((text) => text.isWellFormed()).length).toBeGreaterThan(0)
		expect(
			UTF16LE_MUTANTS.filter((bytes) => decodeUTF16LEOracle(bytes) === undefined).length,
		).toBeGreaterThan(0)
	})

	it('draws random buffers shorter than the limit', () => {
		const buffers = buildRandomBytes(5, 128, 4)

		expect(buffers).toHaveLength(128)
		expect(buffers.every((bytes) => bytes.length < 4)).toBe(true)
		expect(new Set(buffers.map((bytes) => bytes.length)).size).toBe(4)
	})

	it('holds bytes over a supplied buffer whose slice throws', () => {
		const bytes = new SlicelessBytes(new SharedArrayBuffer(4), [0x68, 0x69])

		expect(bytes.buffer).toBeInstanceOf(SharedArrayBuffer)
		expect(bytes).toHaveLength(2)
		expect(Array.from(bytes)).toEqual([0x68, 0x69])
		expect(() => bytes.slice()).toThrow('slice reached')
	})

	it('shrinks the source buffer when a slice reaches the species constructor', () => {
		const bytes = createShrinkingBytes([0x68, 0x69, 0x6a, 0x6b])
		const copy = new Uint8Array(bytes)

		expect(copy).toEqual(new Uint8Array([0x68, 0x69, 0x6a, 0x6b]))
		expect(Array.from(bytes.slice())).toEqual([0x68, 0x00, 0x00, 0x00])
		expect(bytes.buffer.byteLength).toBe(1)
		expect(new ShrinkingCopy(new ArrayBuffer(4, { maxByteLength: 8 }), 3)).toHaveLength(3)
	})

	it('builds a detached view, an out-of-bounds view, and a fixed view over a shrunk buffer', () => {
		const views = createEmptiedViews([0x68, 0x69, 0x6a, 0x6b])

		expect(views.map((row) => row.view.length)).toEqual([0, 0, 0])
		expect(views.map((row) => row.view.buffer.byteLength)).toEqual([0, 1, 2])
		expect(views[0]?.view.buffer.detached).toBe(true)
	})
})

describe('setup bench fixtures', () => {
	it('draws a run from the range its kind selects, at the length that kind admits', () => {
		const ascii = drawBenchRun(0, 0, 0)
		const astral = drawBenchRun(99, 11, 0)

		expect(ascii).toBe(String.fromCodePoint(0x20, 0x27, 0x2e, 0x35))
		expect(Array.from(ascii).length).toBe(4)
		expect(Array.from(astral)).toHaveLength(12)
		expect(
			Array.from(astral).every((character) => (character.codePointAt(0) ?? 0) >= 0x1f300),
		).toBe(true)
		expect(drawBenchRun(85, 0, 0)).toBe(String.fromCodePoint(UTF8_BENCH_RANGES[1]?.[0] ?? -1))
	})

	it('draws a mostly ASCII text carrying every width', () => {
		const text = buildBenchText(2000, 3)
		const widths = new Set(
			Array.from(text, (character) => {
				const point = character.codePointAt(0) ?? 0
				return point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4
			}),
		)
		const ascii = Array.from(text).filter((character) => (character.codePointAt(0) ?? 0) < 0x80)

		expect(text).toBe(buildBenchText(2000, 3))
		expect(text.isWellFormed()).toBe(true)
		expect([...widths].sort()).toEqual([1, 2, 3, 4])
		expect(ascii.length / Array.from(text).length).toBeGreaterThan(0.5)
	})

	it('draws a defined Windows-1252 byte from a draw, replacing an undefined slot', () => {
		expect(drawDefinedByte(0x80 << 8)).toBe(0x80)
		expect(drawDefinedByte(0x81 << 8)).toBe(0x41)
		expect(drawDefinedByte(0x9d << 8)).toBe(0x41)
		expect(drawDefinedByte(0xff << 8)).toBe(0xff)
		expect(drawDefinedByte(0x1234_5678)).toBe(0x56)
	})

	it('draws the bench bytes at the length asked, without an undefined slot, from a seed', () => {
		const bytes = buildCharsetBytes(5000, 3)

		expect(bytes).toHaveLength(5000)
		expect(bytes).toEqual(buildCharsetBytes(5000, 3))
		expect(new Set(bytes).size).toBeGreaterThan(200)
		expect(bytes.some((byte) => WINDOWS_1252_UNDEFINED.includes(byte))).toBe(false)
		expect(CHARSET_BENCH_SIZE).toBeGreaterThan(CHARSET_SHORT_COUNT)
	})

	it('draws short buffers of 8 to 64 bytes without an undefined slot', () => {
		const buffers = buildShortBytes(500, 9)
		const lengths = buffers.map((bytes) => bytes.length)

		expect(buffers).toHaveLength(500)
		expect(buffers).toEqual(buildShortBytes(500, 9))
		expect(Math.min(...lengths)).toBe(8)
		expect(Math.max(...lengths)).toBe(64)
		expect(
			buffers.some((bytes) => bytes.some((byte) => WINDOWS_1252_UNDEFINED.includes(byte))),
		).toBe(false)
	})

	it('draws short texts of 1 to 23 characters', () => {
		const texts = buildBenchStrings(500, 9)
		const lengths = texts.map((text) => Array.from(text).length)

		expect(texts).toHaveLength(500)
		expect(Math.min(...lengths)).toBe(1)
		expect(Math.max(...lengths)).toBe(23)
		expect(texts.every((text) => text.isWellFormed())).toBe(true)
	})

	it('builds the RFC 4648 bench bytes deterministically, carrying every octet value', () => {
		const bytes = buildBenchBytes(4096)

		expect(bytes).toHaveLength(4096)
		expect(bytes).toStrictEqual(buildBenchBytes(4096))
		expect(new Set(bytes).size).toBe(256)
		expect(buildBenchBytes(0)).toHaveLength(0)
		expect(RFC_BENCH_SIZE).toBe(4_000_000)
	})
})
