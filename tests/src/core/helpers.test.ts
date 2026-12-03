import { describe, expect, it } from 'vitest'
import { requireValue } from '@orkestrel/test'
import {
	BOM,
	decodeBase64,
	decodeBase64URL,
	decodeHex,
	decodeLatin1,
	decodeUTF8,
	decodeUTF16LE,
	decodeWindows1252,
	encodeBase64,
	encodeBase64URL,
	encodeHex,
	encodeLatin1,
	encodeUTF8,
	encodeUTF16LE,
	encodeWindows1252,
	isBase64,
	isBase64URL,
	isHex,
	isLatin1,
	isUTF8,
	isUTF16LE,
	isWindows1252,
	measureBase64,
	measureBase64URL,
	measureHex,
	measureUTF8,
} from '@src/core'
import {
	UTF8_ENCODE_LIMIT,
	WINDOWS_1252_BYTES,
	WINDOWS_1252_HIGH,
} from '../../../src/core/constants.js'
import {
	decodeLatin1Oracle,
	decodeUTF8Oracle,
	decodeUTF16LEOracle,
	decodeWindows1252Oracle,
	createEmptiedViews,
	createIteratedBytes,
	createShrinkingBytes,
	createThrowingBytes,
	decodeBase64Oracle,
	decodeBase64URLOracle,
	decodeHexOracle,
	encodeBase64Oracle,
	encodeBase64URLOracle,
	encodeHexOracle,
	encodeLatin1Oracle,
	encodeUTF8Oracle,
	encodeUTF16LEOracle,
	encodeWindows1252Oracle,
	measureBase64Oracle,
	measureBase64URLOracle,
	measureHexOracle,
	measureUTF8Oracle,
	SURROGATE_TEXTS,
	WIDE_TEXTS,
	ASCII_TEXTS,
	createGrowingBytes,
	GrowingLength,
	HEX_MEASURE_TEXTS,
	HEX_MEASURES,
	HEX_OCTETS,
	HEX_SWEEP,
	ILL_FORMED,
	LATIN1_OCTETS,
	LATIN1_REFUSALS,
	MEASURE_MUTANTS,
	MEASURE_TEXTS,
	MEASURES,
	OCTETS,
	RFC_STANDARD,
	SlicelessBytes,
	RFC_URL,
	SEXTETS,
	SWEEP,
	TEXTS,
	UTF8_BOUNDARIES,
	UTF8_EDGE_PAIRS,
	UTF8_KEPT,
	UTF8_MEASURE_TEXTS,
	UTF8_MEASURES,
	UTF8_MUTANTS,
	UTF8_RANDOM,
	UTF8_REFUSALS,
	UTF8_SEEDED_TEXTS,
	UTF8_TRUNCATIONS,
	UTF16_REFUSALS,
	UTF16LE_MUTANTS,
	VECTORS,
	WINDOWS_1252_INDEX,
	WINDOWS_1252_OCTETS,
	WINDOWS_1252_REFUSALS,
	WINDOWS_1252_UNDEFINED,
} from '../../setup.js'

// The laws this package exists to keep, driven as sweeps rather than as spot vectors:
//
// - The round-trip law: decode*(encode*(bytes)) deep-equals bytes, for every byte sequence.
// - The canonical-form law: encode*(decode*(text)) === text, for every text the guard admits.
//
// The canonical-form law is what forces canonical-form decoding, so the sweep carrying it is an
// exhaustive walk over short texts drawn from a character set spanning both alphabets, the pad
// character, and one character neither alphabet holds. Both alphabets are transcribed from
// RFC 4648 in tests/setup.ts rather than imported from the package, so the assertions compare the
// package against the specification instead of against its own table.

describe('the round-trip law — decoding an encoding returns the bytes', () => {
	it('round-trips the whole octet space in one buffer', () => {
		expect(decodeBase64(encodeBase64(OCTETS))).toStrictEqual(OCTETS)
		expect(decodeBase64URL(encodeBase64URL(OCTETS))).toStrictEqual(OCTETS)
		expect(decodeHex(encodeHex(OCTETS))).toStrictEqual(OCTETS)
	})

	it('round-trips every padding residue', () => {
		for (const length of Array.from({ length: 4 }).keys()) {
			const bytes = OCTETS.slice(0, length)

			expect(decodeBase64(encodeBase64(bytes)), `length ${length}`).toStrictEqual(bytes)
			expect(decodeBase64URL(encodeBase64URL(bytes)), `length ${length}`).toStrictEqual(bytes)
			expect(decodeHex(encodeHex(bytes)), `length ${length}`).toStrictEqual(bytes)
		}
	})

	it('round-trips every single byte', () => {
		for (const value of OCTETS) {
			const bytes = new Uint8Array([value])

			expect(decodeBase64(encodeBase64(bytes)), `byte ${value}`).toStrictEqual(bytes)
			expect(decodeBase64URL(encodeBase64URL(bytes)), `byte ${value}`).toStrictEqual(bytes)
		}
	})

	it('round-trips every byte pair, the residue class the unused-bit rule governs', () => {
		const drift = Array.from(OCTETS).flatMap((first) =>
			Array.from(OCTETS).flatMap((second) => {
				const differences: string[] = []
				const bytes = new Uint8Array([first, second])
				const standard = decodeBase64(encodeBase64(bytes))
				const url = decodeBase64URL(encodeBase64URL(bytes))
				if (standard === undefined || standard[0] !== first || standard[1] !== second) {
					differences.push(`§4 ${first},${second}`)
				}
				if (url === undefined || url[0] !== first || url[1] !== second) {
					differences.push(`§5 ${first},${second}`)
				}
				return differences
			}),
		)
		expect(drift).toEqual([])
	})

	it('round-trips the empty sequence and the empty text through the hex face', () => {
		expect(encodeHex(new Uint8Array([]))).toBe('')
		expect(decodeHex('')).toStrictEqual(new Uint8Array([]))
	})

	it('round-trips every single byte through the hex face', () => {
		for (const value of OCTETS) {
			const bytes = new Uint8Array([value])

			expect(decodeHex(encodeHex(bytes)), `byte ${value}`).toStrictEqual(bytes)
		}
	})

	it('round-trips every byte pair through the hex face', () => {
		const drift = Array.from(OCTETS).flatMap((first) =>
			Array.from(OCTETS).flatMap((second) => {
				const bytes = new Uint8Array([first, second])
				const decoded = decodeHex(encodeHex(bytes))
				return decoded === undefined || decoded[0] !== first || decoded[1] !== second
					? [`§8 ${first},${second}`]
					: []
			}),
		)
		expect(drift).toEqual([])
	})
})

describe('the canonical-form law — re-encoding an admitted text returns the text', () => {
	it('re-encodes every admitted sweep text to itself', () => {
		const admitted = SWEEP.filter((text) => isBase64(text))
		const admittedURL = SWEEP.filter((text) => isBase64URL(text))

		expect(admitted.length).toBeGreaterThan(0)
		expect(admittedURL.length).toBeGreaterThan(0)
		expect(SWEEP.length).toBeGreaterThan(admitted.length + admittedURL.length)
		expect(
			admitted.filter((text) => encodeBase64(requireValue(decodeBase64(text))) !== text),
		).toEqual([])
		expect(
			admittedURL.filter((text) => encodeBase64URL(requireValue(decodeBase64URL(text))) !== text),
		).toEqual([])
	})

	it('re-encodes every admitted hex sweep text to itself', () => {
		const admitted = HEX_SWEEP.filter((text) => isHex(text))

		expect(admitted.length).toBeGreaterThan(0)
		expect(HEX_SWEEP.length).toBeGreaterThan(admitted.length)
		expect(admitted.filter((text) => encodeHex(requireValue(decodeHex(text))) !== text)).toEqual([])
	})

	it('refuses every uppercase spelling the hex sweep carries', () => {
		const uppercase = HEX_SWEEP.filter(
			(text) => text !== text.toLowerCase() && isHex(text.toLowerCase()),
		)

		expect(uppercase.length).toBeGreaterThan(0)
		expect(uppercase.filter((text) => isHex(text))).toEqual([])
	})

	it('re-encodes every named vector to itself', () => {
		for (const vector of VECTORS) {
			expect(encodeBase64(requireValue(decodeBase64(vector.standard))), `${vector.name} §4`).toBe(
				vector.standard,
			)
			expect(encodeBase64URL(requireValue(decodeBase64URL(vector.url))), `${vector.name} §5`).toBe(
				vector.url,
			)
		}
	})
})

describe('the measure law — a measure answers the byte-side size without producing the bytes', () => {
	// Two independent walks per face: the measure computes the size from the text and the partner
	// function reports the length of bytes it actually wrote. Neither asks the other, so a grammar
	// rule one of them stops enforcing shows up here as a disagreement. The partner is the decoder on
	// the RFC 4648 faces, whose wire form is text, and the encoder on the UTF-8 face, whose wire form
	// is bytes.
	it('agrees with decodeBase64 on every sweep text', () => {
		const drift = MEASURE_TEXTS.filter((text) => measureBase64(text) !== decodeBase64(text)?.length)

		expect(MEASURE_TEXTS.length).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	it('agrees with decodeBase64URL on every sweep text', () => {
		const drift = MEASURE_TEXTS.filter(
			(text) => measureBase64URL(text) !== decodeBase64URL(text)?.length,
		)

		expect(MEASURE_TEXTS.length).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	it('agrees with decodeHex on every hex sweep text', () => {
		const drift = HEX_MEASURE_TEXTS.filter((text) => measureHex(text) !== decodeHex(text)?.length)

		expect(HEX_MEASURE_TEXTS.length).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	it('agrees with every decoder on every canonical encoding of a byte prefix', () => {
		const results = Array.from({ length: OCTETS.length + 1 }, (_, length) => {
			const differences: string[] = []
			const bytes = OCTETS.slice(0, length)
			if (measureBase64(encodeBase64(bytes)) !== length) differences.push(`§4 length ${length}`)
			if (measureBase64URL(encodeBase64URL(bytes)) !== length)
				differences.push(`§5 length ${length}`)
			if (measureHex(encodeHex(bytes)) !== length) differences.push(`§8 length ${length}`)
			return differences
		})
		const drift = results.flat()
		expect(drift).toEqual([])
	})

	// The sweep texts stop at four characters, so a refusal there is never far from the start. The
	// mutants carry one defect inside an otherwise canonical encoding of up to 24 bytes, which is the
	// class those short texts cannot witness. This case reads what the population actually reaches on
	// each face rather than only its size, because a mutant set that happened to admit everything
	// would pass the law sweep while proving nothing about a refusal.
	it('carries admitted and refused mutants on every face', () => {
		const reach = {
			standard: MEASURE_MUTANTS.filter((text) => measureBase64(text) !== undefined),
			url: MEASURE_MUTANTS.filter((text) => measureBase64URL(text) !== undefined),
			hex: MEASURE_MUTANTS.filter((text) => measureHex(text) !== undefined),
		}
		const longest = MEASURE_MUTANTS.reduce((width, text) => Math.max(width, text.length), 0)

		expect(longest).toBeGreaterThan(4)
		for (const [face, admitted] of Object.entries(reach)) {
			expect(admitted.length, `${face} admits nothing`).toBeGreaterThan(0)
			expect(admitted.length, `${face} refuses nothing`).toBeLessThan(MEASURE_MUTANTS.length)
		}
	})

	it('agrees with encodeUTF8 on every text the UTF-8 measure population reaches', () => {
		const drift = UTF8_MEASURE_TEXTS.filter(
			(text) => measureUTF8(text) !== encodeUTF8(text)?.length,
		)

		expect(UTF8_MEASURE_TEXTS.length).toBeGreaterThan(0)
		expect(
			UTF8_MEASURE_TEXTS.filter((text) => measureUTF8(text) === undefined).length,
		).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	it('measures every UTF-8 width boundary at the width the specification fixes', () => {
		for (const row of UTF8_BOUNDARIES) {
			const text = String.fromCodePoint(row.point)

			expect(measureUTF8(text), `U+${row.point.toString(16)} — ${row.reason}`).toBe(row.width)
			expect(measureUTF8(text), `U+${row.point.toString(16)}`).toBe(encodeUTF8(text)?.length)
		}
	})

	it.for(UTF8_MEASURES)('measures $text in the UTF-8 face — $reason', (row) => {
		expect(measureUTF8(row.text)).toBe(row.length)
		expect(measureUTF8(row.text)).toBe(encodeUTF8(row.text)?.length)
	})

	it.for(MEASURES)('measures $text in both Base64 faces — $reason', (row) => {
		expect(measureBase64(row.text)).toBe(row.standard)
		expect(measureBase64URL(row.text)).toBe(row.url)
		expect(measureBase64(row.text)).toBe(decodeBase64(row.text)?.length)
		expect(measureBase64URL(row.text)).toBe(decodeBase64URL(row.text)?.length)
	})

	it.for(HEX_MEASURES)('measures $text in the hex face — $reason', (row) => {
		expect(measureHex(row.text)).toBe(row.length)
		expect(measureHex(row.text)).toBe(decodeHex(row.text)?.length)
	})

	// The membership ruling the guide states for the charsets that ship no measure. Each encoder named
	// here writes a fixed number of bytes per code unit, so the wire size is `text.length`
	// arithmetic behind the guard the encoder already applies — a measure there would name no walk
	// its encoder skips. This case is what breaks if that stops being true.
	it('leaves the fixed-width charsets no size question a measure would answer', () => {
		const results = TEXTS.map((text) => {
			const differences: string[] = []
			const latin1 = encodeLatin1(text)
			const windows = encodeWindows1252(text)
			const utf16 = encodeUTF16LE(text)
			if (latin1 !== undefined && latin1.length !== text.length) differences.push(`Latin-1 ${text}`)
			if (windows !== undefined && windows.length !== text.length)
				differences.push(`Windows-1252 ${text}`)
			if (utf16 === undefined || utf16.length !== text.length * 2)
				differences.push(`UTF-16LE ${text}`)
			return { differences, admitted: latin1 !== undefined }
		})
		const admitted = results.filter((result) => result.admitted).length
		const drift = results.flatMap((result) => result.differences)

		expect(admitted).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})
})

describe('named vectors', () => {
	it.for(VECTORS)('spells $name in both faces', (vector) => {
		const bytes = new Uint8Array(vector.bytes)

		expect(encodeBase64(bytes)).toBe(vector.standard)
		expect(encodeBase64URL(bytes)).toBe(vector.url)
		expect(decodeBase64(vector.standard)).toStrictEqual(bytes)
		expect(decodeBase64URL(vector.url)).toStrictEqual(bytes)
	})
})

describe('the alphabets', () => {
	it('spells every sextet with the character the specification names', () => {
		for (const value of SEXTETS) {
			const bytes = new Uint8Array([value << 2])

			expect(encodeBase64(bytes).charAt(0), `sextet ${value}`).toBe(RFC_STANDARD.charAt(value))
			expect(encodeBase64URL(bytes).charAt(0), `sextet ${value}`).toBe(RFC_URL.charAt(value))
		}
	})

	it('reads every specification character back to its sextet', () => {
		for (const value of SEXTETS) {
			const bytes = new Uint8Array([value << 2])

			expect(decodeBase64(`${RFC_STANDARD.charAt(value)}A==`), `sextet ${value}`).toStrictEqual(
				bytes,
			)
			expect(decodeBase64URL(`${RFC_URL.charAt(value)}A`), `sextet ${value}`).toStrictEqual(bytes)
		}
	})

	// The hex oracle is the language's own radix conversion, which knows nothing about the package's alphabets,
	// so a range that drifts from the specification disagrees with it in both directions.
	it('spells every octet the way the radix oracle spells it', () => {
		for (const value of OCTETS) {
			expect(encodeHex(new Uint8Array([value])), `byte ${value}`).toBe(HEX_OCTETS[value])
		}
	})

	it('reads every oracle spelling back to its octet', () => {
		for (const value of OCTETS) {
			expect(decodeHex(requireValue(HEX_OCTETS[value])), `byte ${value}`).toStrictEqual(
				new Uint8Array([value]),
			)
		}
	})

	it('refuses each face the characters the other one owns', () => {
		expect(decodeBase64('-_-_')).toBeUndefined()
		expect(decodeBase64URL('+/+/')).toBeUndefined()
		expect(isBase64('-_-_')).toBe(false)
		expect(isBase64URL('+/+/')).toBe(false)
	})
})

// The charset codings run the other way round: bytes are the wire form, so `encode*` takes text and
// `decode*` takes bytes. The two laws survive that inversion unchanged, and the following sweeps
// drive them in the direction each coding's partial function points.
//
// The `latin1` label is not an oracle: it reports `encoding === 'windows-1252'`, so
// `String.fromCharCode` — the coding's own definition — is the ISO-8859-1 oracle instead, carried by
// LATIN1_OCTETS.

describe('the round-trip law — the charset codings', () => {
	it('round-trips every well-formed text through UTF-8 and UTF-16LE', () => {
		const drift = TEXTS.flatMap((text) => {
			const differences: string[] = []
			const utf8 = encodeUTF8(text)
			const utf16 = encodeUTF16LE(text)
			if (utf8 === undefined || decodeUTF8(utf8) !== text)
				differences.push(`UTF-8 ${JSON.stringify(text)}`)
			if (utf16 === undefined || decodeUTF16LE(utf16) !== text) {
				differences.push(`UTF-16LE ${JSON.stringify(text)}`)
			}
			return differences
		})

		expect(TEXTS.length).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	it('spells every UTF-8 width boundary at the width the specification fixes', () => {
		for (const row of UTF8_BOUNDARIES) {
			const text = String.fromCodePoint(row.point)
			const bytes = requireValue(encodeUTF8(text), `U+${row.point.toString(16)}`)

			expect(bytes.length, `U+${row.point.toString(16)} — ${row.reason}`).toBe(row.width)
			expect(decodeUTF8(bytes), `U+${row.point.toString(16)}`).toBe(text)
			expect(decodeUTF16LE(requireValue(encodeUTF16LE(text))), `U+${row.point.toString(16)}`).toBe(
				text,
			)
		}
	})

	it('carries the BOM as data on the UTF-8 and UTF-16LE faces, leading position included', () => {
		const text = `${BOM}id`

		expect(BOM).toBe(String.fromCodePoint(0xfeff))
		expect(encodeUTF8(BOM)).toStrictEqual(new Uint8Array([0xef, 0xbb, 0xbf]))
		expect(encodeUTF16LE(BOM)).toStrictEqual(new Uint8Array([0xff, 0xfe]))
		expect(decodeUTF8(new Uint8Array([0xef, 0xbb, 0xbf, 0x69, 0x64]))).toBe(text)
		expect(decodeUTF16LE(new Uint8Array([0xff, 0xfe, 0x69, 0x00, 0x64, 0x00]))).toBe(text)
		expect(measureUTF8(text)).toBe(5)
	})

	it('round-trips the whole octet space through the Latin-1 face in one buffer', () => {
		expect(encodeLatin1(decodeLatin1(OCTETS))).toStrictEqual(OCTETS)
	})

	it('round-trips every single byte through the Latin-1 face', () => {
		for (const value of OCTETS) {
			const bytes = new Uint8Array([value])

			expect(encodeLatin1(decodeLatin1(bytes)), `byte ${value}`).toStrictEqual(bytes)
		}
	})

	it('round-trips every defined Windows-1252 byte in both directions', () => {
		const drift = Array.from(OCTETS).flatMap((value) => {
			const bytes = new Uint8Array([value])
			const text = decodeWindows1252(bytes)
			if (WINDOWS_1252_UNDEFINED.includes(value)) {
				return text !== undefined ? [`slot ${value} admitted`] : []
			}
			if (text === undefined) return [`byte ${value} refused`]
			return encodeWindows1252(text)?.[0] !== value ? [`byte ${value} re-encoded`] : []
		})

		expect(drift).toEqual([])
	})

	it('round-trips every text the Latin-1 and Windows-1252 faces admit', () => {
		const latin1 = TEXTS.filter((text) => isLatin1(text))
		const windows = TEXTS.filter((text) => encodeWindows1252(text) !== undefined)

		expect(latin1.length).toBeGreaterThan(0)
		expect(windows.length).toBeGreaterThan(0)
		expect(TEXTS.length).toBeGreaterThan(latin1.length)
		expect(TEXTS.length).toBeGreaterThan(windows.length)
		expect(
			latin1.filter((text) => decodeLatin1(requireValue(encodeLatin1(text))) !== text),
		).toEqual([])
		expect(
			windows.filter((text) => decodeWindows1252(requireValue(encodeWindows1252(text))) !== text),
		).toEqual([])
	})
})

describe('the canonical-form law — re-encoding admitted bytes returns the bytes', () => {
	// Two independent walks meet here: the decoder reads the byte grammar and the encoder writes it
	// back from the text alone. A width rule one of them stops enforcing shows up as a disagreement
	// over the exhaustive two-byte space rather than as a spot vector.
	it('re-encodes every admitted byte pair through the UTF-8 and UTF-16LE faces', () => {
		const results = Array.from(OCTETS).flatMap((first) =>
			Array.from(OCTETS, (second) => {
				const differences: string[] = []
				const bytes = new Uint8Array([first, second])
				const utf8 = decodeUTF8(bytes)
				const utf16 = decodeUTF16LE(bytes)
				if (utf8 !== undefined) {
					const back = encodeUTF8(utf8)
					if (back === undefined || back[0] !== first || back[1] !== second) {
						differences.push(`UTF-8 ${first},${second}`)
					}
				}
				if (utf16 !== undefined) {
					const back = encodeUTF16LE(utf16)
					if (back === undefined || back[0] !== first || back[1] !== second) {
						differences.push(`UTF-16LE ${first},${second}`)
					}
				}
				return { differences, utf8: utf8 !== undefined, utf16: utf16 !== undefined }
			}),
		)
		const admittedUTF8 = results.filter((result) => result.utf8).length
		const admittedUTF16 = results.filter((result) => result.utf16).length
		const drift = results.flatMap((result) => result.differences)

		expect(admittedUTF8).toBeGreaterThan(0)
		expect(admittedUTF16).toBeGreaterThan(0)
		expect(admittedUTF8).toBeLessThan(65536)
		expect(admittedUTF16).toBeLessThan(65536)
		expect(drift).toEqual([])
	})

	it('re-encodes every admitted byte pair through the Latin-1 and Windows-1252 faces', () => {
		const drift = Array.from(OCTETS).flatMap((first) =>
			Array.from(OCTETS).flatMap((second) => {
				const differences: string[] = []
				const bytes = new Uint8Array([first, second])
				const latin1 = encodeLatin1(decodeLatin1(bytes))
				if (latin1 === undefined || latin1[0] !== first || latin1[1] !== second) {
					differences.push(`Latin-1 ${first},${second}`)
				}
				const text = decodeWindows1252(bytes)
				if (text === undefined) return differences
				const back = encodeWindows1252(text)
				if (back === undefined || back[0] !== first || back[1] !== second) {
					differences.push(`Windows-1252 ${first},${second}`)
				}
				return differences
			}),
		)

		expect(drift).toEqual([])
	})

	it('reads the Windows-1252 defined mapping as a bijection', () => {
		const entries = Array.from(OCTETS).flatMap((value) => {
			const text = decodeWindows1252(new Uint8Array([value]))
			return text === undefined ? [] : [{ text, value }]
		})
		const owner = new Map(entries.map(({ text, value }) => [text, value]))
		const collisions = entries.flatMap(({ text, value }, index) => {
			const previous = entries.slice(0, index).findLast((entry) => entry.text === text)
			return previous === undefined ? [] : [`${previous.value},${value}`]
		})

		expect(collisions).toEqual([])
		expect(owner.size).toBe(OCTETS.length - WINDOWS_1252_UNDEFINED.length)
	})

	it('reads the Latin-1 mapping as the identity bijection', () => {
		const drift = Array.from(OCTETS).flatMap((value) => {
			const text = decodeLatin1(new Uint8Array([value]))
			return text.length !== 1 || text.codePointAt(0) !== value ? [`byte ${value}`] : []
		})

		expect(drift).toEqual([])
		expect(new Set(LATIN1_OCTETS).size).toBe(OCTETS.length)
	})
})

describe('the strict refusals — each charset door, pinned', () => {
	it.for(UTF8_REFUSALS)('refuses $bytes on the UTF-8 face — $reason', (row) => {
		const bytes = new Uint8Array(row.bytes)

		expect(decodeUTF8(bytes)).toBeUndefined()
		expect(isUTF8(bytes)).toBe(false)
	})

	it.for(UTF16_REFUSALS)('refuses $bytes on the UTF-16LE face — $reason', (row) => {
		const bytes = new Uint8Array(row.bytes)

		expect(decodeUTF16LE(bytes)).toBeUndefined()
		expect(isUTF16LE(bytes)).toBe(false)
	})

	it.for(WINDOWS_1252_UNDEFINED)('refuses the undefined Windows-1252 slot %i', (value) => {
		const bytes = new Uint8Array([value])

		expect(decodeWindows1252(bytes)).toBeUndefined()
		expect(isWindows1252(bytes)).toBe(false)
		// The WHATWG index maps this slot to its own C1 control, so the platform oracle admits
		// exactly what this coding refuses. That divergence is the reason the oracle sweep runs
		// over the defined bytes alone.
		expect(WINDOWS_1252_OCTETS[value]).toBe(String.fromCharCode(value))
	})

	it.for(LATIN1_REFUSALS)('refuses $text on the Latin-1 face — $reason', (row) => {
		expect(encodeLatin1(row.text)).toBeUndefined()
		expect(isLatin1(row.text)).toBe(false)
	})

	it.for(WINDOWS_1252_REFUSALS)('refuses $text on the Windows-1252 face — $reason', (row) => {
		expect(encodeWindows1252(row.text)).toBeUndefined()
	})

	it.for(ILL_FORMED)('refuses $text on both text sides — $reason', (row) => {
		expect(row.text.isWellFormed()).toBe(false)
		expect(encodeUTF8(row.text)).toBeUndefined()
		expect(encodeUTF16LE(row.text)).toBeUndefined()
	})

	it('refuses every C1 control on the Windows-1252 text side', () => {
		const admitted = Array.from({ length: 0x20 }, (_, index) => index + 0x80).filter(
			(point) => encodeWindows1252(String.fromCharCode(point)) !== undefined,
		)

		expect(admitted).toEqual([])
	})
})

describe('the oracles — the same codings, read by a mechanism that can disagree', () => {
	it('decodes every byte pair the way the shipped UTF-8 and UTF-16LE walks do', () => {
		const drift = Array.from(OCTETS).flatMap((first) =>
			Array.from(OCTETS).flatMap((second) => {
				const differences: string[] = []
				const bytes = new Uint8Array([first, second])
				if (decodeUTF8(bytes) !== decodeUTF8Oracle(bytes))
					differences.push(`UTF-8 ${first},${second}`)
				if (decodeUTF16LE(bytes) !== decodeUTF16LEOracle(bytes)) {
					differences.push(`UTF-16LE ${first},${second}`)
				}
				return differences
			}),
		)

		expect(drift).toEqual([])
	})

	// The two-byte sweep reads every pair as a whole buffer, so it never presents a defect that sits
	// inside a longer sequence with valid text on both sides. Wrapping each pair between two `A`
	// bytes moves every one of those pairs into the middle of a buffer the decoder has already
	// started walking, which is where a width that consumes one byte too many or a continuation
	// check that runs off the end shows up.
	it('decodes every embedded byte pair the way the strict UTF-8 decoder does', () => {
		const results = Array.from(OCTETS).flatMap((first) =>
			Array.from(OCTETS, (second) => {
				const bytes = new Uint8Array([0x41, first, second, 0x41])
				const ours = decodeUTF8(bytes)
				return {
					admitted: ours !== undefined,
					differences: ours !== decodeUTF8Oracle(bytes) ? [`${first},${second}`] : [],
				}
			}),
		)
		const admitted = results.filter((result) => result.admitted).length
		const drift = results.flatMap((result) => result.differences)

		expect(admitted).toBeGreaterThan(0)
		expect(admitted).toBeLessThan(65536)
		expect(drift).toEqual([])
	})

	// A canonical encoding mutated one byte at a time reaches the defects a pair sweep cannot reach
	// at all: the overlong spellings of a four-byte code point, the encoded surrogates a canonical
	// U+D7FF sits one lead byte away from, and every continuation byte that stops being one.
	it('decodes every one-byte mutation of every boundary encoding the way the oracle does', () => {
		const results = UTF8_BOUNDARIES.flatMap((row) => {
			const canonical = requireValue(
				encodeUTF8(String.fromCodePoint(row.point)),
				`U+${row.point.toString(16)}`,
			)
			return Array.from(canonical.keys()).flatMap((position) =>
				Array.from(OCTETS, (value) => {
					const bytes = Uint8Array.from(canonical)
					bytes[position] = value
					const ours = decodeUTF8(bytes)
					return {
						admitted: ours !== undefined,
						differences:
							ours !== decodeUTF8Oracle(bytes)
								? [`U+${row.point.toString(16)} at ${position} as ${value}`]
								: [],
					}
				}),
			)
		})
		const admitted = results.filter((result) => result.admitted).length
		const compared = results.length
		const drift = results.flatMap((result) => result.differences)

		expect(compared).toBe(UTF8_BOUNDARIES.reduce((total, row) => total + row.width, 0) * 256)
		expect(admitted).toBeGreaterThan(0)
		expect(admitted).toBeLessThan(compared)
		expect(drift).toEqual([])
	})

	// The written-out high table and the WHATWG index share no provenance with each other, but the
	// index defines all 256 slots, so it is silent on exactly the omissions that make this code page
	// what it is. WINDOWS_1252_INDEX is the second mechanism that can speak there: a hand
	// transcription of the published table, carrying the characters rather than their code points and
	// omitting the undefined slots, the way RFC_STANDARD is the second mechanism for the alphabets.
	it('reads the written-out high table entry by entry against the published index', () => {
		const drift = Object.entries(WINDOWS_1252_HIGH).flatMap(([key, point]) => {
			const character = WINDOWS_1252_INDEX[key]
			if (character === undefined) return [`${key} absent from the index`]
			return character.codePointAt(0) !== point ? [`${key} names another character`] : []
		})
		const extra = Object.keys(WINDOWS_1252_INDEX).filter(
			(key) => !Object.hasOwn(WINDOWS_1252_HIGH, key),
		)

		expect(drift).toEqual([])
		expect(extra).toEqual([])
		expect(Object.keys(WINDOWS_1252_INDEX).length).toBe(0x20 - WINDOWS_1252_UNDEFINED.length)
		expect(
			WINDOWS_1252_UNDEFINED.filter((value) => Object.hasOwn(WINDOWS_1252_INDEX, String(value))),
		).toEqual([])
	})

	it('decodes every single byte and every pinned refusal the way the oracles do', () => {
		const drift = [
			...Array.from(OCTETS).flatMap((value) => {
				const bytes = new Uint8Array([value])
				return decodeUTF8(bytes) !== decodeUTF8Oracle(bytes) ? [`byte ${value}`] : []
			}),
			...[...UTF8_REFUSALS, ...UTF16_REFUSALS].flatMap((row) => {
				const differences: string[] = []
				const bytes = new Uint8Array(row.bytes)
				if (decodeUTF8(bytes) !== decodeUTF8Oracle(bytes)) differences.push(`UTF-8 ${row.reason}`)
				if (decodeUTF16LE(bytes) !== decodeUTF16LEOracle(bytes))
					differences.push(`UTF-16LE ${row.reason}`)
				return differences
			}),
		]

		expect(drift).toEqual([])
	})

	it('encodes every well-formed text the way the shipped UTF-8 walk does', () => {
		const drift = TEXTS.flatMap((text) => {
			const ours = requireValue(encodeUTF8(text), JSON.stringify(text))
			const theirs = requireValue(encodeUTF8Oracle(text), JSON.stringify(text))
			if (ours.length !== theirs.length) return [`length ${JSON.stringify(text)}`]
			return theirs.some((byte, index) => ours[index] !== byte) ? [JSON.stringify(text)] : []
		})

		expect(TEXTS.length).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	it('reads its own UTF-16LE encodings back through the shipped UTF-16LE walk', () => {
		const drift = TEXTS.flatMap((text) => {
			const bytes = requireValue(encodeUTF16LE(text), JSON.stringify(text))
			return decodeUTF16LEOracle(bytes) !== text ? [JSON.stringify(text)] : []
		})

		expect(drift).toEqual([])
	})

	// The oracle here is restricted to the bytes it agrees on. The WHATWG windows-1252 index defines
	// an entry for every byte, so it cannot judge the slots this coding refuses; those are pinned
	// directly in the strict-refusal rows instead.
	it('decodes every defined Windows-1252 byte the way the WHATWG index does', () => {
		const values = Array.from(OCTETS).filter((value) => !WINDOWS_1252_UNDEFINED.includes(value))
		const compared = values.length
		const drift = values
			.filter((value) => decodeWindows1252(new Uint8Array([value])) !== WINDOWS_1252_OCTETS[value])
			.map((value) => `byte ${value}`)

		expect(compared).toBe(OCTETS.length - WINDOWS_1252_UNDEFINED.length)
		expect(drift).toEqual([])
	})

	it('encodes every defined Windows-1252 character back to the byte the index names', () => {
		const drift = Array.from(OCTETS).flatMap((value) => {
			if (WINDOWS_1252_UNDEFINED.includes(value)) return []
			const character = requireValue(WINDOWS_1252_OCTETS[value], `byte ${value}`)
			return encodeWindows1252(character)?.[0] !== value ? [`byte ${value}`] : []
		})

		expect(drift).toEqual([])
	})

	it('decodes every byte the way ISO-8859-1 defines it, which the latin1 label does not', () => {
		const results = Array.from(OCTETS, (value) => {
			const character = requireValue(LATIN1_OCTETS[value], `byte ${value}`)
			return {
				value,
				differences: decodeLatin1(new Uint8Array([value])) !== character ? [`byte ${value}`] : [],
				disagrees: WINDOWS_1252_OCTETS[value] !== character,
			}
		})
		const drift = results.flatMap((result) => result.differences)
		const labelDisagrees = results
			.filter((result) => result.disagrees)
			.map((result) => result.value)

		expect(drift).toEqual([])
		// The WHATWG `latin1` label is windows-1252, so the two codings part company across the high
		// band. This assertion is what stops a later reader reaching for that label as the oracle.
		expect(labelDisagrees.length).toBeGreaterThan(0)
		expect(labelDisagrees.every((value) => value >= 0x80 && value <= 0x9f)).toBe(true)
	})
})

// `decodeUTF8` hands its bytes to the host's fatal decoder. These rows pin what that delegation must
// keep: the shipped walk's answer for every buffer, the refusal set the doc block names, the BOM
// kept as data, the views the declared type admits, and a shared decoder that carries nothing from
// one call to the next.
describe('the host decoder — decodeUTF8 answers what the shipped walk answered', () => {
	it('decodes the empty buffer to the empty text', () => {
		expect(decodeUTF8(new Uint8Array())).toBe('')
		expect(decodeUTF8(new Uint8Array(new ArrayBuffer(8), 8))).toBe('')
	})

	it('keeps a leading and a mid-stream BOM as U+FEFF', () => {
		expect(decodeUTF8(new Uint8Array([0xef, 0xbb, 0xbf]))).toBe(BOM)
		expect(decodeUTF8(new Uint8Array([0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf]))).toBe(`${BOM}${BOM}`)
		expect(decodeUTF8(new Uint8Array([0x68, 0xef, 0xbb, 0xbf, 0x69]))).toBe(`h${BOM}i`)
	})

	it.for(UTF8_KEPT)('keeps $reason', (row) => {
		expect(decodeUTF8(new Uint8Array(row.bytes))).toBe(row.text)
		expect(decodeUTF8(new Uint8Array([0x68, ...row.bytes, 0x69]))).toBe(`h${row.text}i`)
	})

	it.for(UTF8_EDGE_PAIRS)('admits and refuses either side of the $reason edge', (row) => {
		expect(decodeUTF8(new Uint8Array(row.admitted))).toBe(row.text)
		expect(decodeUTF8(new Uint8Array(row.refused))).toBeUndefined()
		expect(decodeUTF8Oracle(new Uint8Array(row.admitted))).toBe(row.text)
		expect(decodeUTF8Oracle(new Uint8Array(row.refused))).toBeUndefined()
	})

	it.for(UTF8_TRUNCATIONS)("refuses $reason at the buffer's end", (row) => {
		expect(decodeUTF8(new Uint8Array(row.bytes))).toBeUndefined()
		expect(decodeUTF8(new Uint8Array(row.bytes.slice(0, 1)))).toBe('h')
	})

	it('decodes a subarray at a nonzero byteOffset from its own bytes alone', () => {
		const buffer = new Uint8Array([0xe2, 0x82, 0xac, 0x68, 0x69, 0xe2, 0x82])
		const view = buffer.subarray(3, 5)

		expect(view.byteOffset).toBe(3)
		expect(decodeUTF8(view)).toBe('hi')
		expect(decodeUTF8(buffer.subarray(1, 5))).toBeUndefined()
		expect(decodeUTF8(buffer.subarray(0, 5))).toBe('€hi')
		expect(decodeUTF8(buffer.subarray(3))).toBeUndefined()
	})

	it('decodes a view over a SharedArrayBuffer from a copy', () => {
		const bytes = new SlicelessBytes(new SharedArrayBuffer(4), [0x68, 0xe2, 0x82, 0xac])
		const refused = new SlicelessBytes(new SharedArrayBuffer(3), [0x68, 0xe2, 0x82])
		const growable = new SlicelessBytes(
			new SharedArrayBuffer(2, { maxByteLength: 8 }),
			[0x68, 0x69],
		)

		expect(bytes.buffer).toBeInstanceOf(SharedArrayBuffer)
		expect(decodeUTF8(bytes)).toBe('h€')
		expect(decodeUTF8(refused)).toBeUndefined()
		expect(decodeUTF8(growable)).toBe('hi')
		expect(decodeUTF8(new Uint8Array(new SharedArrayBuffer(0)))).toBe('')
	})

	it('decodes a resizable view whose own slice throws from its bytes', () => {
		const bytes = new SlicelessBytes(
			new ArrayBuffer(4, { maxByteLength: 16 }),
			[0x68, 0xe2, 0x82, 0xac],
		)

		expect(() => bytes.slice()).toThrow('slice reached')
		expect(decodeUTF8(bytes)).toBe('h€')
	})

	it('decodes a resizable view whose species shrinks the buffer to its full bytes', () => {
		const bytes = createShrinkingBytes([0x68, 0xe2, 0x82, 0xac])

		expect(decodeUTF8(bytes)).toBe('h€')
		expect(bytes).toHaveLength(4)
	})

	it.for(createEmptiedViews([0x68, 0xe2, 0x82, 0xac]))(
		'answers the empty text for $reason',
		(row) => {
			expect(row.view).toHaveLength(0)
			expect(decodeUTF8(row.view)).toBe('')
			expect(isUTF8(row.view)).toBe(true)
		},
	)

	it('answers a refused call and then an accepted call on the same module instance', () => {
		expect(decodeUTF8(new Uint8Array([0xe2, 0x82]))).toBeUndefined()
		expect(decodeUTF8(new Uint8Array([0xac]))).toBeUndefined()
		expect(decodeUTF8(new Uint8Array([0xe2, 0x82, 0xac]))).toBe('€')
		expect(decodeUTF8(new Uint8Array([0x68, 0xc0, 0x80]))).toBeUndefined()
		expect(decodeUTF8(new Uint8Array([0x68, 0x69]))).toBe('hi')
	})

	it('round-trips every seeded text through encodeUTF8 and decodeUTF8', () => {
		const drift = UTF8_SEEDED_TEXTS.filter((text) => {
			const bytes = encodeUTF8(text)
			return bytes === undefined || decodeUTF8(bytes) !== text
		})
		const leading = UTF8_SEEDED_TEXTS.filter((text) => text.startsWith(BOM)).length

		expect(UTF8_SEEDED_TEXTS.length).toBeGreaterThan(0)
		expect(leading).toBeGreaterThan(0)
		expect(drift).toEqual([])
	})

	// Each population runs against two controls beside the oracle: a fatal decoder that strips a
	// leading BOM and a decoder that replaces instead of refusing. Each must disagree with the oracle
	// somewhere in the population, which shows the population reaches the BOM rule and the refusals.
	it('decodes every seeded random buffer the way the shipped walk does', () => {
		const stripping = new TextDecoder('utf-8', { fatal: true })
		const lenient = new TextDecoder('utf-8', { ignoreBOM: true })
		const results = UTF8_RANDOM.map((bytes, index) => {
			const expected = decodeUTF8Oracle(bytes)
			return {
				drift: decodeUTF8(bytes) !== expected ? [index] : [],
				admitted: expected !== undefined,
				lenient: lenient.decode(bytes) !== expected,
			}
		})
		const leads = new Set(UTF8_RANDOM.flatMap((bytes) => (bytes.length > 0 ? [bytes[0]] : [])))

		expect(results.flatMap((result) => result.drift)).toEqual([])
		expect(results.filter((result) => result.admitted).length).toBeGreaterThan(0)
		expect(results.filter((result) => result.lenient).length).toBeGreaterThan(0)
		expect(leads.size).toBe(256)
		expect(stripping.decode(new Uint8Array([0xef, 0xbb, 0xbf]))).toBe('')
	})

	it('decodes every seeded mutation of valid UTF-8 the way the shipped walk does', () => {
		const stripping = new TextDecoder('utf-8', { fatal: true })
		const lenient = new TextDecoder('utf-8', { ignoreBOM: true })
		const results = UTF8_MUTANTS.map((bytes, index) => {
			const expected = decodeUTF8Oracle(bytes)
			const control = expected === undefined ? undefined : stripping.decode(bytes)
			return {
				drift: decodeUTF8(bytes) !== expected ? [index] : [],
				admitted: expected !== undefined,
				stripping: control !== expected,
				lenient: lenient.decode(bytes) !== expected,
			}
		})

		expect(results.flatMap((result) => result.drift)).toEqual([])
		expect(results.filter((result) => result.admitted).length).toBeGreaterThan(0)
		expect(results.filter((result) => !result.admitted).length).toBeGreaterThan(0)
		expect(results.filter((result) => result.stripping).length).toBeGreaterThan(0)
		expect(results.filter((result) => result.lenient).length).toBeGreaterThan(0)
	})
})

// Four walks moved to counted loops: `measureHex`, `measureBase64`, `measureUTF8`, and `encodeHex`
// index their input instead of allocating a position array or an iterator chain. Each row holds the
// function against its shipped walk, from codec 0.0.14 for `measureHex`, `measureBase64`, and
// `encodeHex` and from codec 0.0.12 for `measureUTF8`, over the populations the law sweeps already
// read, plus the rows a code-unit walk could miscount: lone surrogates, astral pairs, odd-length
// hex, and uppercase hex. A count beside each row shows its population reaches both answers.
describe('the counted walks — each answers what its shipped walk answered', () => {
	const hexTexts = [...HEX_MEASURE_TEXTS, 'abc', 'ABCD', 'aBcD', '0A', 'a', '00FF', 'ff00ff0']
	const utf8Texts = [...UTF8_MEASURE_TEXTS, ...UTF8_SEEDED_TEXTS, ...SURROGATE_TEXTS]

	it('measures every hex text the way the shipped walk does', () => {
		const answers = hexTexts.map((text) => ({
			text,
			ours: measureHex(text),
			theirs: measureHexOracle(text),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === undefined).length).toBeGreaterThan(0)
		expect(answers.filter((row) => row.theirs !== undefined).length).toBeGreaterThan(0)
	})

	it('measures every Base64 text the way the shipped walk does', () => {
		const answers = MEASURE_TEXTS.map((text) => ({
			text,
			ours: measureBase64(text),
			theirs: measureBase64Oracle(text),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === undefined).length).toBeGreaterThan(0)
		expect(answers.filter((row) => (row.theirs ?? 0) > 3).length).toBeGreaterThan(0)
	})

	it('measures every UTF-8 text the way the shipped walk does, surrogates included', () => {
		const answers = utf8Texts.map((text) => ({
			text,
			ours: measureUTF8(text),
			theirs: measureUTF8Oracle(text),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === undefined).length).toBeGreaterThan(0)
		expect(SURROGATE_TEXTS.map((text) => measureUTF8(text))).toEqual([
			4,
			6,
			8,
			8,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
			undefined,
		])
	})

	it('encodes every byte buffer as hex the way the shipped walk does', () => {
		const buffers = [OCTETS, OCTETS.subarray(250), ...UTF8_RANDOM, ...UTF8_MUTANTS]
		const drift = buffers.filter((bytes) => encodeHex(bytes) !== encodeHexOracle(bytes))

		expect(buffers.length).toBeGreaterThan(OCTETS.length)
		expect(drift).toEqual([])
		expect(encodeHex(OCTETS.subarray(250))).toBe('fafbfcfdfeff')
	})

	it('encodes the indexed bytes of a view whose own iterator is replaced', () => {
		const bytes = createIteratedBytes([0xab, 0xcd], [0x01])

		expect(encodeHex(bytes)).toBe('abcd')
	})

	// The RFC 4648 walks classify each code unit, through a value table or a range, so each sweep also
	// reads what the population reaches: the oracle must refuse some texts and admit others, or the
	// comparison proves nothing.
	const rfcTexts = [
		...SWEEP,
		...HEX_SWEEP,
		...MEASURE_MUTANTS,
		...MEASURE_TEXTS,
		...HEX_MEASURE_TEXTS,
		...WIDE_TEXTS,
		...ASCII_TEXTS,
	]
	const rfcBuffers = [
		...Array.from({ length: OCTETS.length + 1 }, (_, length) => OCTETS.slice(0, length)),
		...Array.from({ length: OCTETS.length }, (_, start) => OCTETS.subarray(start)),
		...UTF8_RANDOM,
		...UTF8_MUTANTS,
	]

	it('decodes every Base64 text the way the shipped walk does', () => {
		const answers = rfcTexts.map((text) => ({
			text,
			ours: String(decodeBase64(text)),
			theirs: String(decodeBase64Oracle(text)),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === 'undefined').length).toBeGreaterThan(0)
		expect(answers.filter((row) => row.theirs !== 'undefined').length).toBeGreaterThan(0)
	})

	it('decodes every base64url text the way the shipped walk does', () => {
		const answers = rfcTexts.map((text) => ({
			text,
			ours: String(decodeBase64URL(text)),
			theirs: String(decodeBase64URLOracle(text)),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === 'undefined').length).toBeGreaterThan(0)
		expect(answers.filter((row) => row.theirs !== 'undefined').length).toBeGreaterThan(0)
	})

	it('decodes every hex text the way the shipped walk does', () => {
		const answers = rfcTexts.map((text) => ({
			text,
			ours: String(decodeHex(text)),
			theirs: String(decodeHexOracle(text)),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === 'undefined').length).toBeGreaterThan(0)
		expect(answers.filter((row) => row.theirs !== 'undefined').length).toBeGreaterThan(0)
	})

	it('measures every base64url text the way the shipped walk does', () => {
		const answers = rfcTexts.map((text) => ({
			text,
			ours: measureBase64URL(text),
			theirs: measureBase64URLOracle(text),
		}))

		expect(answers.filter((row) => row.ours !== row.theirs)).toEqual([])
		expect(answers.filter((row) => row.theirs === undefined).length).toBeGreaterThan(0)
		expect(answers.filter((row) => (row.theirs ?? 0) > 3).length).toBeGreaterThan(0)
	})

	it('measures every hex and Base64 text of the wider populations the way the shipped walk does', () => {
		const drift = rfcTexts.filter(
			(text) =>
				measureHex(text) !== measureHexOracle(text) ||
				measureBase64(text) !== measureBase64Oracle(text),
		)

		expect(drift).toEqual([])
	})

	it('encodes every byte buffer as Base64 and base64url the way the shipped walks do', () => {
		const drift = rfcBuffers.filter(
			(bytes) =>
				encodeBase64(bytes) !== encodeBase64Oracle(bytes) ||
				encodeBase64URL(bytes) !== encodeBase64URLOracle(bytes) ||
				encodeHex(bytes) !== encodeHexOracle(bytes),
		)

		expect(rfcBuffers.length).toBeGreaterThan(OCTETS.length)
		expect(drift).toEqual([])
		expect(encodeBase64(OCTETS.subarray(253))).toBe('/f7/')
		expect(encodeBase64URL(OCTETS.subarray(254))).toBe('_v8')
	})

	it('refuses every code unit above 0x7F in each decoder, measure, and guard', () => {
		const admitted = WIDE_TEXTS.filter(
			(text) =>
				decodeBase64(text) !== undefined ||
				decodeBase64URL(text) !== undefined ||
				decodeHex(text) !== undefined ||
				measureBase64(text) !== undefined ||
				measureBase64URL(text) !== undefined ||
				measureHex(text) !== undefined ||
				isBase64(text) ||
				isBase64URL(text) ||
				isHex(text),
		)

		expect(WIDE_TEXTS.length).toBeGreaterThan(0)
		expect(admitted).toEqual([])
		expect(decodeBase64('0000')).toBeDefined()
		expect(decodeBase64URL('0000')).toBeDefined()
		expect(decodeHex('0000')).toBeDefined()
	})

	it('answers each guard with what its partial function answers over the wide texts', () => {
		const drift = [...WIDE_TEXTS, ...rfcTexts].filter(
			(text) =>
				isBase64(text) !== (decodeBase64(text) !== undefined) ||
				isBase64URL(text) !== (decodeBase64URL(text) !== undefined) ||
				isHex(text) !== (decodeHex(text) !== undefined),
		)

		expect(drift).toEqual([])
	})

	it('refuses +, /, =, and a length of 4k + 1 in the url face and decodes its own characters', () => {
		const refused = [
			'AAA+',
			'AAA/',
			'AAA=',
			'AA==',
			'+AAA',
			'/AAA',
			'=AAA',
			...['A', 'AAAAA', 'AAAAAAAAA'],
		]

		for (const text of refused) {
			expect(decodeBase64URL(text), `${text}`).toBeUndefined()
			expect(measureBase64URL(text), `${text}`).toBeUndefined()
			expect(isBase64URL(text), `${text}`).toBe(false)
		}
		expect(decodeBase64URL('-_-_')).toStrictEqual(new Uint8Array([0xfb, 0xff, 0xbf]))
		expect(measureBase64URL('-_-_')).toBe(3)
	})

	it('refuses an uppercase digit, an odd length, and a prefix in the hex face', () => {
		expect(decodeHex('AB')).toBeUndefined()
		expect(decodeHex('a')).toBeUndefined()
		expect(decodeHex('0x')).toBeUndefined()
	})
})

// Seven charset faces moved off their shipped walks: `encodeUTF8` and `decodeUTF16LE` onto the host,
// `decodeLatin1` and `decodeWindows1252` onto the host decoder through widened pairs, and the three
// encode walks onto counted loops. Each row holds the face against the walk it shipped in codec
// 0.0.14 over every one- and two-byte input, the octet space, the seeded populations, and the
// refusal tables. The two decode walks read the caller's iterator, so these sweeps run over plain
// views and the following indexed-read cases assert the replaced-iterator answer directly.
describe('the charset walks — each answers what its shipped walk answered', () => {
	const units = Array.from({ length: 0x10000 }, (_, unit) => String.fromCharCode(unit))
	const texts = [
		...TEXTS,
		...SURROGATE_TEXTS,
		...ILL_FORMED.map((row) => row.text),
		...LATIN1_REFUSALS.map((row) => row.text),
		...WINDOWS_1252_REFUSALS.map((row) => row.text),
		...UTF8_SEEDED_TEXTS,
		...units,
	]
	const singles = Array.from(OCTETS, (value) => new Uint8Array([value]))
	const pairs = Array.from(OCTETS).flatMap((first) =>
		Array.from(OCTETS, (second) => new Uint8Array([first, second])),
	)
	const buffers = [
		new Uint8Array(),
		OCTETS,
		...singles,
		...pairs,
		...UTF8_RANDOM,
		...UTF8_MUTANTS,
		...UTF16LE_MUTANTS,
		...[...UTF8_REFUSALS, ...UTF16_REFUSALS].map((row) => new Uint8Array(row.bytes)),
	]

	it.for([
		{ name: 'UTF-8', ours: encodeUTF8, theirs: encodeUTF8Oracle },
		{ name: 'Latin-1', ours: encodeLatin1, theirs: encodeLatin1Oracle },
		{ name: 'Windows-1252', ours: encodeWindows1252, theirs: encodeWindows1252Oracle },
		{ name: 'UTF-16LE', ours: encodeUTF16LE, theirs: encodeUTF16LEOracle },
	])('encodes every text the way the shipped $name walk does', (row) => {
		const answers = texts.map((text) => ({ text, ours: row.ours(text), theirs: row.theirs(text) }))

		expect(
			answers.filter((answer) => answer.ours?.toString() !== answer.theirs?.toString()),
		).toEqual([])
		expect(answers.filter((answer) => answer.ours instanceof Uint8Array).length).toBeGreaterThan(0)
		expect(answers.filter((answer) => answer.theirs === undefined).length).toBeGreaterThan(0)
		expect(answers.filter((answer) => answer.theirs !== undefined).length).toBeGreaterThan(0)
	})

	it.for([
		{ name: 'Latin-1', ours: decodeLatin1, theirs: decodeLatin1Oracle },
		{ name: 'Windows-1252', ours: decodeWindows1252, theirs: decodeWindows1252Oracle },
		{ name: 'UTF-16LE', ours: decodeUTF16LE, theirs: decodeUTF16LEOracle },
	])('decodes every buffer the way the shipped $name walk does', (row) => {
		const answers = buffers.map((bytes) => ({
			bytes,
			ours: row.ours(bytes),
			theirs: row.theirs(bytes),
		}))

		expect(answers.filter((answer) => answer.ours !== answer.theirs)).toEqual([])
		expect(answers.length).toBeGreaterThan(OCTETS.length * OCTETS.length)
		expect(answers.filter((answer) => (answer.theirs?.length ?? 0) > 1).length).toBeGreaterThan(0)
	})

	it('reaches both answers of each partial decoder in the buffers it sweeps', () => {
		const windows = buffers.map((bytes) => decodeWindows1252Oracle(bytes))
		const utf16 = buffers.map((bytes) => decodeUTF16LEOracle(bytes))

		expect(windows.filter((text) => text === undefined).length).toBeGreaterThan(0)
		expect(windows.filter((text) => text !== undefined).length).toBeGreaterThan(0)
		expect(utf16.filter((text) => text === undefined).length).toBeGreaterThan(0)
		expect(utf16.filter((text) => text !== undefined).length).toBeGreaterThan(0)
	})

	it('refuses every pinned refusal row on the rewritten faces', () => {
		expect(LATIN1_REFUSALS.filter((row) => encodeLatin1(row.text) !== undefined)).toEqual([])
		expect(
			WINDOWS_1252_REFUSALS.filter((row) => encodeWindows1252(row.text) !== undefined),
		).toEqual([])
		expect(ILL_FORMED.filter((row) => encodeUTF16LE(row.text) !== undefined)).toEqual([])
		expect(
			UTF16_REFUSALS.filter((row) => decodeUTF16LE(new Uint8Array(row.bytes)) !== undefined),
		).toEqual([])
		expect(
			WINDOWS_1252_UNDEFINED.filter(
				(value) => decodeWindows1252(new Uint8Array([value])) !== undefined,
			),
		).toEqual([])
	})

	it('encodes each text the way the shipped walk does on either side of the walk limit', () => {
		const lengths = [UTF8_ENCODE_LIMIT - 1, UTF8_ENCODE_LIMIT, UTF8_ENCODE_LIMIT + 1]
		const boundary = lengths.flatMap((length) => [
			'a'.repeat(length),
			'é'.repeat(length),
			'€'.repeat(length),
			'😀'.repeat(Math.floor(length / 2)) + 'a'.repeat(length % 2),
			'a'.repeat(length % 2) + '😀'.repeat(Math.floor(length / 2)),
			Array.from({ length }, (_, index) => ['a', 'é', '€', '￿'][index % 4]).join(''),
			'a'.repeat(length - 2) + '😀',
			'a'.repeat(length - 1) + '\ud800',
			'\udc00' + 'a'.repeat(length - 1),
		])
		const answers = boundary.map((text) => ({
			text,
			ours: encodeUTF8(text),
			theirs: encodeUTF8Oracle(text),
		}))

		expect([...new Set(boundary.map((text) => text.length))]).toEqual(lengths)
		expect(
			answers.filter((answer) => answer.ours?.toString() !== answer.theirs?.toString()),
		).toEqual([])
		expect(
			answers.filter(
				(answer) =>
					answer.ours !== undefined &&
					(answer.ours.byteOffset !== 0 || answer.ours.buffer.byteLength !== answer.ours.length),
			),
		).toEqual([])
		expect(answers.filter((answer) => answer.theirs === undefined)).toHaveLength(6)
	})

	it('answers a view at byteOffset 0 over a buffer of exactly its length from encodeUTF8', () => {
		const lengths = [0, 1, 4096, 4_000_000]
		const answers = lengths.map((length) => requireValue(encodeUTF8('a'.repeat(length))))

		expect(answers.map((bytes) => bytes.length)).toEqual(lengths)
		expect(answers.map((bytes) => bytes.byteOffset)).toEqual([0, 0, 0, 0])
		expect(answers.map((bytes) => bytes.buffer.byteLength)).toEqual(lengths)
		expect(requireValue(encodeUTF8('é€😀')).buffer.byteLength).toBe(9)
	})
})

describe('the Windows-1252 byte table — the exact inverse of the high table', () => {
	it('holds one entry per high-table entry and maps each back', () => {
		const high = Object.entries(WINDOWS_1252_HIGH)
		const inverse = Object.entries(WINDOWS_1252_BYTES)

		expect(inverse).toHaveLength(high.length)
		expect(high.filter(([byte, point]) => WINDOWS_1252_BYTES[point] !== Number(byte))).toEqual([])
		expect(inverse.filter(([point, byte]) => WINDOWS_1252_HIGH[byte] !== Number(point))).toEqual([])
		expect(Object.isFrozen(WINDOWS_1252_BYTES)).toBe(true)
	})

	it('reads the byte table entry by entry against the published index', () => {
		const index = Object.entries(WINDOWS_1252_INDEX)
		const drift = index.filter(
			([byte, character]) => WINDOWS_1252_BYTES[character.codePointAt(0) ?? -1] !== Number(byte),
		)

		expect(index).toHaveLength(Object.keys(WINDOWS_1252_BYTES).length)
		expect(drift).toEqual([])
	})

	it('holds no entry for an undefined slot, a C1 control, or a Latin-1 character', () => {
		const values = Object.values(WINDOWS_1252_BYTES)

		expect(values.filter((byte) => WINDOWS_1252_UNDEFINED.includes(byte))).toEqual([])
		expect(Object.keys(WINDOWS_1252_BYTES).filter((point) => Number(point) <= 0xff)).toEqual([])
	})
})

describe('the indexed reads — a face reads its caller bytes by index', () => {
	it('decodes the indexed bytes of a view whose own iterator is replaced', () => {
		const latin = createIteratedBytes([0x68, 0xe9, 0x80], [0x01])
		const windows = createIteratedBytes([0x41, 0x80, 0x95], [0x01])

		expect(decodeLatin1(latin)).toBe('hé\u0080')
		expect(decodeWindows1252(windows)).toBe('A€•')
		expect(decodeLatin1Oracle(latin)).toBe('\u0001')
		expect(decodeWindows1252Oracle(windows)).toBe('\u0001')
	})

	it('decodes the indexed bytes of a view whose iterator yields a long run of other bytes', () => {
		const run = Array.from({ length: 100_000 }, () => 0x41)
		const latin = createIteratedBytes([0x68, 0x69], run)
		const windows = createIteratedBytes([0x68, 0x69], run)

		expect(decodeLatin1(latin)).toBe('hi')
		expect(decodeWindows1252(windows)).toBe('hi')
		expect(decodeLatin1Oracle(latin)).toHaveLength(run.length)
		expect(decodeWindows1252Oracle(windows)).toHaveLength(run.length)
	})

	it('decodes without a throw a view whose iterator getter throws', () => {
		const bytes = createThrowingBytes([0x68, 0x69])

		expect(decodeLatin1(bytes)).toBe('hi')
		expect(decodeWindows1252(bytes)).toBe('hi')
		expect(() => decodeLatin1Oracle(bytes)).toThrow('iterator reached')
		expect(() => decodeWindows1252Oracle(bytes)).toThrow('iterator reached')
	})

	it.for(createEmptiedViews([0x68, 0xe2, 0x82, 0xac]))(
		'decodes the empty text for $reason',
		(row) => {
			expect(row.view).toHaveLength(0)
			expect(decodeLatin1(row.view)).toBe('')
			expect(decodeWindows1252(row.view)).toBe('')
			expect(decodeUTF16LE(row.view)).toBe('')
			expect(() => decodeLatin1Oracle(row.view)).toThrow(TypeError)
		},
	)

	it('refuses an undefined slot in a view whose own iterator is replaced', () => {
		const bytes = createIteratedBytes([0x41, 0x81], [0x42])

		expect(decodeWindows1252(bytes)).toBeUndefined()
		expect(decodeWindows1252Oracle(bytes)).toBe('B')
	})
})

// A view whose own `length` getter answers more on each read is outside the input domain; these
// cases pin only that each walk reads the length once and so ends.
describe('the length reads — a face reads its caller length once', () => {
	it('encodes a view whose own length grows on every read as hex after one read', () => {
		const counter = new GrowingLength(1)

		expect(encodeHex(createGrowingBytes([0x68], counter))).toBe('68')
		expect(counter.reads).toBe(1)
	})

	it('decodes a view whose own length grows on every read as Latin-1 after one read', () => {
		const counter = new GrowingLength(1)

		expect(decodeLatin1(createGrowingBytes([0x68], counter))).toBe('h')
		expect(counter.reads).toBe(1)
	})

	it('decodes a view whose own length grows on every read as Windows-1252 after one read', () => {
		const counter = new GrowingLength(1)

		expect(decodeWindows1252(createGrowingBytes([0x68], counter))).toBe('h')
		expect(counter.reads).toBe(1)
	})

	it('encodes a view whose own length grows on every read as Base64 after one read', () => {
		const counter = new GrowingLength(1)

		expect(encodeBase64(createGrowingBytes([0x68], counter))).toBe('aA==')
		expect(counter.reads).toBe(1)
	})

	it('encodes a view whose own length grows on every read as base64url after one read', () => {
		const counter = new GrowingLength(1)

		expect(encodeBase64URL(createGrowingBytes([0x68], counter))).toBe('aA')
		expect(counter.reads).toBe(1)
	})
})

describe('the host decoder — decodeUTF16LE answers what the shipped walk answered', () => {
	it('keeps a leading and a mid-stream FF FE as U+FEFF', () => {
		expect(decodeUTF16LE(new Uint8Array([0xff, 0xfe]))).toBe(BOM)
		expect(decodeUTF16LE(new Uint8Array([0xff, 0xfe, 0x69, 0x00]))).toBe(`${BOM}i`)
		expect(decodeUTF16LE(new Uint8Array([0x68, 0x00, 0xff, 0xfe, 0x69, 0x00]))).toBe(`h${BOM}i`)
	})

	it('refuses every odd length, shared and resizable views included', () => {
		const odd = Array.from({ length: 9 }, (_, index) => OCTETS.slice(0, index * 2 + 1))
		const shared = new SlicelessBytes(new SharedArrayBuffer(3), [0x68, 0x00, 0x69])
		const growable = new SlicelessBytes(
			new ArrayBuffer(3, { maxByteLength: 8 }),
			[0x68, 0x00, 0x69],
		)

		expect(odd.filter((bytes) => decodeUTF16LE(bytes) !== undefined)).toEqual([])
		expect(decodeUTF16LE(shared)).toBeUndefined()
		expect(decodeUTF16LE(growable)).toBeUndefined()
	})

	it('decodes a view over a shared or a resizable buffer the way it decodes a copy', () => {
		const values = [0x68, 0x00, 0xac, 0x20, 0x3d, 0xd8, 0x00, 0xde]
		const shared = new SlicelessBytes(new SharedArrayBuffer(8), values)
		const growable = new SlicelessBytes(new ArrayBuffer(8, { maxByteLength: 16 }), values)
		const refused = new SlicelessBytes(new SharedArrayBuffer(4), [0x68, 0x00, 0x00, 0xd8])
		const species = createShrinkingBytes(values)

		expect(shared.buffer).toBeInstanceOf(SharedArrayBuffer)
		expect(decodeUTF16LE(shared)).toBe('h€😀')
		expect(decodeUTF16LE(growable)).toBe('h€😀')
		expect(decodeUTF16LE(species)).toBe('h€😀')
		expect(species).toHaveLength(values.length)
		expect(decodeUTF16LE(refused)).toBeUndefined()
		expect(decodeUTF16LE(new Uint8Array(new SharedArrayBuffer(0)))).toBe('')
	})

	it('decodes a subarray at a nonzero byteOffset from its own bytes alone', () => {
		const buffer = new Uint8Array([0x00, 0xd8, 0x68, 0x00, 0x69, 0x00, 0x00, 0xd8])

		expect(decodeUTF16LE(buffer.subarray(2, 6))).toBe('hi')
		expect(decodeUTF16LE(buffer.subarray(0, 4))).toBeUndefined()
		expect(decodeUTF16LE(buffer.subarray(2))).toBeUndefined()
	})

	it('answers a refused call and then an accepted call on the same module instance', () => {
		expect(decodeUTF16LE(new Uint8Array([0x00, 0xd8]))).toBeUndefined()
		expect(decodeUTF16LE(new Uint8Array([0x00, 0xdc]))).toBeUndefined()
		expect(decodeUTF16LE(new Uint8Array([0x68, 0x00]))).toBe('h')
	})
})
