import { BOM, encodeBase64, encodeBase64URL, encodeHex } from '@src/core'
import { HEX_ALPHABET, WINDOWS_1252_HIGH } from '../src/core/constants.js'

/** Builds the distinct prefixes of every fixed-width word in least-significant-digit order. */
export function buildCodecTexts(characters: readonly string[], width: number): readonly string[] {
	const words = Array.from({ length: characters.length ** width }, (_, index) => {
		const parts = Array.from(
			{ length: width },
			(_character, position) =>
				characters[Math.floor(index / characters.length ** position) % characters.length] ?? '',
		)
		return parts.map((_part, position) => parts.slice(0, position + 1).join(''))
	})
	return [...new Set(['', ...words.flat()])]
}

/**
 * Draws a xorshift32 stream from a seed, each draw an unsigned 32-bit integer.
 *
 * The stream is a pure function of the seed, so a population drawn from it is identical on every
 * host and every run, which `Math.random` cannot promise.
 */
export function buildDraws(seed: number, count: number): readonly number[] {
	const draws = new Uint32Array(count)
	let state = seed
	for (let index = 0; index < count; index++) {
		const left = state ^ (state << 13)
		const right = left ^ (left >>> 17)
		state = (right ^ (right << 5)) >>> 0
		draws[index] = state
	}
	return Array.from(draws)
}

/** Transcribes the RFC 4648 §4 alphabet from the specification. */
export const RFC_STANDARD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
/** Transcribes the RFC 4648 §5 url alphabet from the specification. */
export const RFC_URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
/** Reads each RFC 4648 §4 character back to its sextet, built from the transcribed alphabet. */
export const RFC_STANDARD_SEXTETS: Readonly<Record<string, number>> = Object.freeze(
	Object.fromEntries(Array.from(RFC_STANDARD, (character, index) => [character, index] as const)),
)
/** Reads each lowercase hex digit back to its nibble, built from the §8 alphabet. */
export const HEX_NIBBLES: Readonly<Record<string, number>> = Object.freeze(
	Object.fromEntries(Array.from(HEX_ALPHABET, (character, index) => [character, index] as const)),
)
/** Carries every octet value in one buffer. */
export const OCTETS = Uint8Array.from({ length: 256 }, (_value, index) => index)
/** Carries the sextet population, so an alphabet sweep reads one index per character. */
export const SEXTETS = Array.from({ length: 64 }, (_value, index) => index)

/**
 * Carries every octet's hex spelling, in octet order.
 *
 * The digits come from the language's own radix conversion rather than from this package's table,
 * so the hex sweep compares `encodeHex` against a mechanism that can disagree with it instead of
 * re-deriving the answer the way the source does.
 */
export const HEX_OCTETS: readonly string[] = Array.from(OCTETS, (byte) =>
	byte.toString(16).padStart(2, '0'),
)

/** Names canonical vectors: one value, its §4 spelling, and its §5 spelling. */
export const VECTORS: ReadonlyArray<{
	readonly name: string
	readonly bytes: readonly number[]
	readonly standard: string
	readonly url: string
}> = [
	{ name: 'the empty sequence', bytes: [], standard: '', url: '' },
	{ name: 'hi', bytes: [104, 105], standard: 'aGk=', url: 'aGk' },
	{
		name: 'the alphabet-splitting bytes',
		bytes: [0xfb, 0xff, 0xbf],
		standard: '+/+/',
		url: '-_-_',
	},
	{ name: 'one byte', bytes: [0x69], standard: 'aQ==', url: 'aQ' },
	{ name: 'a full group of zeros', bytes: [0, 0, 0], standard: 'AAAA', url: 'AAAA' },
]

/**
 * Mixes admitted and refused texts, each row stating what both faces owe it.
 *
 * The expectations are written out rather than derived, so a decoder that starts admitting a
 * refused form fails here instead of agreeing with itself.
 */
export const MEMBERSHIP: ReadonlyArray<{
	readonly text: string
	readonly standard: boolean
	readonly url: boolean
	readonly reason: string
}> = [
	{ text: '', standard: true, url: true, reason: 'the empty text' },
	{ text: 'AAAA', standard: true, url: true, reason: 'a group both alphabets spell alike' },
	{ text: 'aGk=', standard: true, url: false, reason: 'padding, which §5 has none of' },
	{ text: 'aGk', standard: false, url: true, reason: 'no padding, which §4 requires' },
	{ text: '+/+/', standard: true, url: false, reason: 'the §4 characters' },
	{ text: '-_-_', standard: false, url: true, reason: 'the §5 characters' },
	{ text: 'aQ==', standard: true, url: false, reason: 'the canonical spelling of 0x69' },
	{ text: 'aQ', standard: false, url: true, reason: 'the §5 spelling of 0x69' },
	{ text: 'aa==', standard: false, url: false, reason: 'a non-zero unused trailing bit' },
	{ text: 'aa', standard: false, url: false, reason: 'a non-zero unused trailing bit' },
	{ text: 'AB==', standard: false, url: false, reason: 'the two-pad unused bit 0x01' },
	{ text: 'AI==', standard: false, url: false, reason: 'the two-pad unused bit 0x08' },
	{ text: 'AC==', standard: false, url: false, reason: 'the two-pad unused bit 0x02' },
	{ text: 'AAB=', standard: false, url: false, reason: 'the one-pad unused bit 0x01' },
	{ text: 'AA==', standard: true, url: false, reason: 'the padded two-character residue' },
	{ text: 'AA', standard: false, url: true, reason: 'the unpadded two-character residue' },
	{ text: 'AQ D', standard: false, url: false, reason: 'whitespace' },
	{ text: 'A', standard: false, url: false, reason: 'a length off the group boundary' },
	{ text: 'AQID=', standard: false, url: false, reason: 'padding off the group boundary' },
	{ text: '====', standard: false, url: false, reason: 'padding with no data' },
	{ text: 'A===', standard: false, url: false, reason: 'padding wider than the group allows' },
	{ text: 'AA=A', standard: false, url: false, reason: 'padding inside the group' },
	{
		text: 'AAAA\n',
		standard: false,
		url: false,
		reason: 'a trailing newline, refused at the length residue',
	},
]

/**
 * Mixes admitted and refused hex texts, each row stating the bytes the §8 face owes it.
 *
 * `bytes` carries the decoded sequence for an admitted text and `undefined` for a refused one, so
 * one row pins `isHex` and `decodeHex` to the same answer. Each `reason` names the rule that
 * actually refuses the text: an odd length is read before any character is looked up, so `'a b'`
 * and `'ab\n'` never reach their whitespace.
 */
export const HEX_MEMBERSHIP: ReadonlyArray<{
	readonly text: string
	readonly bytes: readonly number[] | undefined
	readonly reason: string
}> = [
	{ text: 'ab', bytes: [0xab], reason: 'the canonical lowercase spelling' },
	{ text: '', bytes: [], reason: 'the empty text' },
	{ text: 'AB', bytes: undefined, reason: 'uppercase, which re-encodes as ab' },
	{ text: 'aB', bytes: undefined, reason: 'one uppercase digit' },
	{ text: 'abc', bytes: undefined, reason: 'an odd length' },
	{ text: '0xab', bytes: undefined, reason: 'a 0x prefix' },
	{ text: 'a b', bytes: undefined, reason: 'whitespace, refused at the odd length' },
	{ text: 'ab\n', bytes: undefined, reason: 'a trailing newline, refused at the odd length' },
	{ text: 'g0', bytes: undefined, reason: 'a character outside the alphabet' },
]

/**
 * Characters spanning the hex alphabet, its uppercase spelling, and characters it does not hold.
 *
 * `A` and `F` witness the uppercase refusal at both ends of the letter range; `x`, the space, and
 * the newline are characters the alphabet lacks, so a walk that admits one fails the canonical sweep.
 */
export const HEX_SWEEP_CHARACTERS: readonly string[] = [
	'0',
	'9',
	'a',
	'f',
	'A',
	'F',
	'x',
	' ',
	'\n',
]

/** Deduplicates the hex sweep population. */
export const HEX_SWEEP: readonly string[] = buildCodecTexts(HEX_SWEEP_CHARACTERS, 4)

/**
 * Names measure vectors: one text and the decoded byte length each Base64 face owes it.
 *
 * The table carries a column per face, the way {@link MEMBERSHIP} does, because the padding a text
 * carries moves the `standard` and `url` answers in opposite directions: `'aGk='` measures on §4
 * and is refused on §5, and `'aGk'` measures on §5 and is refused on §4. A refused text owes
 * `undefined`.
 */
export const MEASURES: ReadonlyArray<{
	readonly text: string
	readonly standard: number | undefined
	readonly url: number | undefined
	readonly reason: string
}> = [
	{ text: '', standard: 0, url: 0, reason: 'the empty text' },
	{ text: 'aGk=', standard: 2, url: undefined, reason: 'one pad character, which §5 has none of' },
	{ text: 'aGk', standard: undefined, url: 2, reason: 'no padding, which §4 requires' },
	{ text: 'AQID', standard: 3, url: 3, reason: 'a full group both faces spell alike' },
	{ text: 'aa==', standard: undefined, url: undefined, reason: 'a non-zero unused trailing bit' },
	{ text: 'aa', standard: undefined, url: undefined, reason: 'that bit without the padding' },
	{
		text: 'A',
		standard: undefined,
		url: undefined,
		reason: 'a length off the group boundary no padding completes',
	},
]

/** Names hex measure vectors: one §8 text and the decoded byte length it owes, or `undefined`. */
export const HEX_MEASURES: ReadonlyArray<{
	readonly text: string
	readonly length: number | undefined
	readonly reason: string
}> = [
	{ text: '', length: 0, reason: 'the empty text' },
	{ text: 'ab', length: 1, reason: 'one byte' },
	{ text: 'abcd', length: 2, reason: 'two bytes' },
	{ text: 'AB', length: undefined, reason: 'uppercase, which re-encodes as ab' },
	{ text: 'abc', length: undefined, reason: 'an odd length' },
]

/** Values no guard may narrow, none of which is a string. */
export const FOREIGN: readonly unknown[] = [
	undefined,
	null,
	0,
	4,
	Number.NaN,
	true,
	{},
	[],
	['aGk='],
	new Uint8Array([104, 105]),
	Symbol('aGk='),
]

/**
 * Characters spanning both alphabets, the pad, and characters neither alphabet holds.
 *
 * B and h witness the low and high unused-bit positions in both pad classes; `*` is a character
 * neither alphabet holds, so a walk that admits it fails the canonical sweep.
 */
export const SWEEP_CHARACTERS: readonly string[] = [
	'A',
	'Q',
	'a',
	'q',
	'B',
	'h',
	'0',
	'+',
	'/',
	'-',
	'_',
	'=',
	' ',
	'*',
]

/** Deduplicates the sweep population. */
export const SWEEP: readonly string[] = buildCodecTexts(SWEEP_CHARACTERS, 4)

// ── The measure mutant population ────────────────────────────────────────────
//
// The sweep populations reach four characters, so every refused text a measure meets there is short
// enough that a grammar walk and a length arithmetic agree by accident. The mutants are longer: each
// one is a canonical encoding of an octet prefix carrying exactly one substitution, insertion, or
// truncation, so a refusal lands deep inside a text whose prefix is admissible.
//
// The generator is a written-out xorshift32 over a constant seed rather than `Math.random`, so the
// population is identical on every host and every run. The draws are produced first and consumed
// second, which keeps the state advance in one place.

/** The characters a mutant can carry: both Base64 alphabets, the pad, uppercase hex, and foreigners. */
const MUTANT_CHARACTERS = 'AQaqBh09fF+/-_= \n*x'
/** The longest octet prefix the mutant bases encode. */
const MUTANT_PREFIX = 24
/** The mutants drawn per base encoding. */
const MUTANT_ROUNDS = 8
/** The xorshift32 seed, constant so the population never moves. */
const MUTANT_SEED = 0x1252c0de

// The draws per mutant are the mutation, the position, and the character, over every base.
const MUTANT_DRAWS = buildDraws(MUTANT_SEED, MUTANT_PREFIX * 3 * MUTANT_ROUNDS * 3)

const MUTANT_BASES = Array.from({ length: MUTANT_PREFIX }, (_, index) => {
	const bytes = OCTETS.slice(0, index + 1)
	return [encodeBase64(bytes), encodeBase64URL(bytes), encodeHex(bytes)].flatMap((base, face) => [
		base,
		...Array.from({ length: MUTANT_ROUNDS }, (_draw, round) => {
			const cursor = ((index * 3 + face) * MUTANT_ROUNDS + round) * 3
			const mutation = (MUTANT_DRAWS[cursor] ?? 0) % 3
			const position = (MUTANT_DRAWS[cursor + 1] ?? 0) % base.length
			const character = MUTANT_CHARACTERS.charAt(
				(MUTANT_DRAWS[cursor + 2] ?? 0) % MUTANT_CHARACTERS.length,
			)
			return mutation === 0
				? base.slice(0, position) + character + base.slice(position + 1)
				: mutation === 1
					? base.slice(0, position) + character + base.slice(position)
					: base.slice(0, position)
		}),
	])
})

/**
 * Carries the deterministic mutant population: canonical encodings of octet prefixes, each also
 * present under one substitution, insertion, or truncation.
 *
 * Every measure sweeps every mutant, whichever face produced the base. The sound-triple law holds
 * over every string rather than over one face's own texts, so a §4 mutant is a refused hex text and
 * a hex mutant is a refused §5 text, and each measure owes `undefined` on both walks for it.
 */
export const MEASURE_MUTANTS: readonly string[] = [...new Set(MUTANT_BASES.flat())]

/**
 * Collects every text the Base64 measure law sweeps: the sweep population, both tables, and the
 * mutants.
 */
export const MEASURE_TEXTS: readonly string[] = [
	...SWEEP,
	...MEMBERSHIP.map((row) => row.text),
	...MEASURES.map((row) => row.text),
	...MEASURE_MUTANTS,
]

/**
 * Collects every text the hex measure law sweeps: the hex sweep population, both tables, and the
 * mutants.
 */
export const HEX_MEASURE_TEXTS: readonly string[] = [
	...HEX_SWEEP,
	...HEX_MEMBERSHIP.map((row) => row.text),
	...HEX_MEASURES.map((row) => row.text),
	...MEASURE_MUTANTS,
]

/**
 * Names the frames a wide code unit replaces one character of: the text before the group, the
 * group, and the text after it. A group alone reaches the final group of a walk, a group before a
 * group reaches its loop, and the two shorter groups reach the §5 tail.
 */
export const WIDE_FRAMES: ReadonlyArray<readonly [string, string, string]> = [
	['', '0000', ''],
	['', '0000', '0000'],
	['0000', '0000', ''],
	['0000', 'AA', ''],
	['0000', '000', ''],
]

/**
 * Carries every text that holds one code unit from U+0080 to U+00FF, or one from U+0100 to U+FFFF
 * whose low 8 bits are a Base64 or hex alphabet character, at each position of each
 * {@link WIDE_FRAMES} group, framed by valid characters.
 *
 * A walk that truncates or masks a code unit before it classifies admits a wide text as the
 * alphabet character the mask leaves, and a walk whose value table stops short of 256 entries
 * admits a unit from U+0080 to U+00FF, so every decoder, measure, and guard owes each one a
 * refusal. The group `'0000'` is admitted by all three faces, so the unit is the only cause of a
 * refusal.
 */
export const WIDE_TEXTS: readonly string[] = Array.from(
	{ length: 0x10000 - 0x80 },
	(_, index) => index + 0x80,
)
	.filter(
		(unit) =>
			unit <= 0xff ||
			(RFC_STANDARD + RFC_URL + HEX_ALPHABET).includes(String.fromCharCode(unit & 0xff)),
	)
	.flatMap((unit) =>
		WIDE_FRAMES.flatMap(([before, group, after]) =>
			Array.from(
				group,
				(_, position) =>
					before +
					group.slice(0, position) +
					String.fromCharCode(unit) +
					group.slice(position + 1) +
					after,
			),
		),
	)

/**
 * Carries every text that holds one code unit from U+0000 to U+007F outside the hex alphabet, at
 * each position of each {@link WIDE_FRAMES} group, framed by valid characters.
 *
 * The hex alphabet is the overlap of all three alphabets, so each face's sweep meets every ASCII
 * unit outside its own alphabet, and a range bound moved by one admits a text the walk shipped in
 * codec 0.0.14 refuses. A unit inside a face's alphabet reaches the oracle comparison like any
 * other text.
 */
export const ASCII_TEXTS: readonly string[] = Array.from({ length: 0x80 }, (_, unit) =>
	String.fromCharCode(unit),
)
	.filter((character) => !HEX_ALPHABET.includes(character))
	.flatMap((character) =>
		WIDE_FRAMES.flatMap(([before, group, after]) =>
			Array.from(
				group,
				(_, position) =>
					before + group.slice(0, position) + character + group.slice(position + 1) + after,
			),
		),
	)

/** Holds the reads after which a {@link GrowingLength} throws, so a walk that rereads it ends. */
export const GROWING_READ_LIMIT = 100_000

/**
 * Counts the reads of a view's own `length` getter. It answers the view's true length on the first
 * read and one more on each later read, and throws past {@link GROWING_READ_LIMIT} reads.
 */
export class GrowingLength {
	readonly #base: number
	#reads = 0

	constructor(base: number) {
		this.#base = base
	}

	get reads(): number {
		return this.#reads
	}

	read(): number {
		this.#reads += 1
		if (this.#reads > GROWING_READ_LIMIT) throw new Error('length read past the limit')
		return this.#base + this.#reads - 1
	}
}

/** Builds bytes whose own `length` getter answers through `counter`, which counts each read. */
export function createGrowingBytes(
	values: readonly number[],
	counter: GrowingLength,
): Uint8Array<ArrayBuffer> {
	const bytes = Uint8Array.from(values)
	Object.defineProperty(bytes, 'length', { get: () => counter.read() })
	return bytes
}

/** Sizes the RFC 4648 bench inputs in bytes and code units. */
export const RFC_BENCH_SIZE = 4_000_000

/**
 * Builds mixed bytes from a multiplicative hash of the index, so every octet value recurs and no
 * run of the output repeats.
 */
export function buildBenchBytes(length: number): Uint8Array<ArrayBuffer> {
	return Uint8Array.from({ length }, (_, index) => Math.imul(index + 1, 0x9e3779b1) >>> 24)
}

// ── The charset oracles ──────────────────────────────────────────────────────
//
// Each `{export}Oracle` holds its export's walk from codec 0.0.12 or 0.0.14 and reads no platform table.
//
// - `TextDecoder('latin1')` is windows-1252, so LATIN1_OCTETS reads `String.fromCharCode` instead.
// - The WHATWG windows-1252 index defines all 256 slots, so WINDOWS_1252_UNDEFINED names the bytes
//   a sweep against WINDOWS_1252_OCTETS excludes.
// - A fatal `TextDecoder` strips a leading BOM unless `ignoreBOM` is set.

const WINDOWS_1252_DECODER = new TextDecoder('windows-1252')
const UTF8_ENCODER = new TextEncoder()

/**
 * Decodes strict UTF-8 by walking the RFC 3629 grammar code point by code point, the walk
 * `decodeUTF8` shipped in codec 0.0.12, answering `undefined` for every refused sequence.
 *
 * `decodeUTF8` delegates to the host's fatal decoder, so this walk is the second mechanism that can
 * disagree with it: it reads no platform table, keeps a leading BOM because it discards no byte,
 * and returns `undefined` where the host throws.
 */
export function decodeUTF8Oracle(bytes: Uint8Array): string | undefined {
	const text: string[] = []
	const positions = Array.from({ length: bytes.length }).keys()
	for (const index of positions) {
		const lead = bytes[index] ?? 0
		const width =
			lead < 0x80
				? 1
				: lead >= 0xc2 && lead <= 0xdf
					? 2
					: lead >= 0xe0 && lead <= 0xef
						? 3
						: lead >= 0xf0 && lead <= 0xf4
							? 4
							: 0
		if (width === 0 || index + width > bytes.length) return undefined
		const point = positions.take(width - 1).reduce<number | undefined>(
			(value, position) => {
				if (value === undefined) return undefined
				const continuation = bytes[position] ?? 0
				return (continuation & 0xc0) === 0x80 ? (value << 6) | (continuation & 0x3f) : undefined
			},
			width === 1 ? lead : lead & (0xff >> (width + 1)),
		)
		if (point === undefined) return undefined
		if (width === 3 && point < 0x800) return undefined
		if (width === 4 && point < 0x10000) return undefined
		if (point >= 0xd800 && point <= 0xdfff) return undefined
		if (point > 0x10ffff) return undefined
		text.push(String.fromCodePoint(point))
	}
	return text.join('')
}

/**
 * Decodes UTF-16LE by walking code units and pairing surrogates, the walk `decodeUTF16LE` shipped in
 * codec 0.0.14, answering `undefined` for an odd length and for an unpaired surrogate.
 *
 * It keeps a leading FF FE as U+FEFF, the stance the host decoder takes under `ignoreBOM`.
 */
export function decodeUTF16LEOracle(bytes: Uint8Array): string | undefined {
	if (bytes.length % 2 !== 0) return undefined
	const text: string[] = []
	const positions = Array.from({ length: bytes.length / 2 }, (_, index) => index * 2).values()
	for (const index of positions) {
		const unit = ((bytes[index + 1] ?? 0) << 8) | (bytes[index] ?? 0)
		if (unit >= 0xdc00 && unit <= 0xdfff) return undefined
		if (unit >= 0xd800 && unit <= 0xdbff) {
			if (index + 4 > bytes.length) return undefined
			const trail = ((bytes[index + 3] ?? 0) << 8) | (bytes[index + 2] ?? 0)
			if (trail < 0xdc00 || trail > 0xdfff) return undefined
			text.push(String.fromCharCode(unit, trail))
			positions.next()
			continue
		}
		text.push(String.fromCharCode(unit))
	}
	return text.join('')
}

/**
 * Encodes text as UTF-8 code point by code point, the walk `encodeUTF8` shipped in codec 0.0.14,
 * answering `undefined` for ill-formed text.
 */
export function encodeUTF8Oracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (!text.isWellFormed()) return undefined
	const bytes = Array.from(text).flatMap((character) => {
		const point = character.codePointAt(0) ?? 0
		if (point < 0x80) {
			return [point]
		} else if (point < 0x800) {
			return [0xc0 | (point >> 6), 0x80 | (point & 0x3f)]
		} else if (point < 0x10000) {
			return [0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f)]
		} else {
			return [
				0xf0 | (point >> 18),
				0x80 | ((point >> 12) & 0x3f),
				0x80 | ((point >> 6) & 0x3f),
				0x80 | (point & 0x3f),
			]
		}
	})
	return Uint8Array.from(bytes)
}

/** Encodes text as ISO-8859-1 through a key walk, the walk `encodeLatin1` shipped in codec 0.0.14. */
export function encodeLatin1Oracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	const bytes = new Uint8Array(text.length)
	for (const index of bytes.keys()) {
		const unit = text.charCodeAt(index)
		if (unit > 0xff) return undefined
		bytes[index] = unit
	}
	return bytes
}

/**
 * Decodes ISO-8859-1 through the caller's own iterator, the walk `decodeLatin1` shipped in codec
 * 0.0.14.
 *
 * It reads the caller's iterator, so a sweep runs it over plain views and the indexed-read cases
 * assert the answer for a replaced iterator directly.
 */
export function decodeLatin1Oracle(bytes: Uint8Array): string {
	return Iterator.from(bytes)
		.map((byte) => String.fromCharCode(byte))
		.toArray()
		.join('')
}

/**
 * Encodes text as Windows-1252 by searching the high table, the walk `encodeWindows1252` shipped in
 * codec 0.0.14, answering `undefined` for a character outside the code page.
 */
export function encodeWindows1252Oracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	const entries = Object.entries(WINDOWS_1252_HIGH)
	const bytes = new Uint8Array(text.length)
	for (const index of bytes.keys()) {
		const unit = text.charCodeAt(index)
		if (unit < 0x80 || (unit >= 0xa0 && unit <= 0xff)) {
			bytes[index] = unit
			continue
		}
		const entry = entries.find(([, point]) => point === unit)
		if (entry === undefined) return undefined
		bytes[index] = Number(entry[0])
	}
	return bytes
}

/**
 * Decodes Windows-1252 through the caller's own iterator, the walk `decodeWindows1252` shipped in
 * codec 0.0.14, answering `undefined` for an undefined slot.
 *
 * It reads the caller's iterator, so a sweep runs it over plain views.
 */
export function decodeWindows1252Oracle(bytes: Uint8Array): string | undefined {
	const text: string[] = []
	for (const byte of bytes) {
		if (byte < 0x80 || byte >= 0xa0) {
			text.push(String.fromCharCode(byte))
			continue
		}
		const point = WINDOWS_1252_HIGH[byte]
		if (point === undefined) return undefined
		text.push(String.fromCharCode(point))
	}
	return text.join('')
}

/**
 * Encodes text as UTF-16LE through a position walk, the walk `encodeUTF16LE` shipped in codec
 * 0.0.14, answering `undefined` for ill-formed text.
 */
export function encodeUTF16LEOracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (!text.isWellFormed()) return undefined
	const bytes = new Uint8Array(text.length * 2)
	for (const index of Array.from({ length: text.length }).keys()) {
		const unit = text.charCodeAt(index)
		bytes[index * 2] = unit & 0xff
		bytes[index * 2 + 1] = (unit >> 8) & 0xff
	}
	return bytes
}

/**
 * Builds bytes whose own `Symbol.iterator` yields `yielded` instead of the indexed bytes, so a test
 * reads whether a function takes the bytes by index or through the iterator.
 */
export function createIteratedBytes(
	values: readonly number[],
	yielded: readonly number[],
): Uint8Array<ArrayBuffer> {
	const bytes = Uint8Array.from(values)
	const iterator = [...yielded]
	Object.defineProperty(bytes, Symbol.iterator, { value: iterator[Symbol.iterator].bind(iterator) })
	return bytes
}

/**
 * Builds bytes whose own `Symbol.iterator` getter throws, so a test reads whether a function reaches
 * the iterator at all.
 */
export function createThrowingBytes(values: readonly number[]): Uint8Array<ArrayBuffer> {
	const bytes = Uint8Array.from(values)
	Object.defineProperty(bytes, Symbol.iterator, {
		get() {
			throw new Error('iterator reached')
		},
	})
	return bytes
}

/** Measures UTF-8 by reducing over code points, the walk `measureUTF8` shipped in codec 0.0.12. */
export function measureUTF8Oracle(text: string): number | undefined {
	if (!text.isWellFormed()) return undefined
	return Iterator.from(text).reduce((total, character) => {
		const point = character.codePointAt(0) ?? 0
		return total + (point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4)
	}, 0)
}

/** Measures hex text a digit at a time, the walk `measureHex` shipped in codec 0.0.14. */
export function measureHexOracle(text: string): number | undefined {
	if (text.length % 2 !== 0) return undefined
	for (let index = 0; index < text.length; index++) {
		if (HEX_NIBBLES[text.charAt(index)] === undefined) return undefined
	}
	return text.length / 2
}

/** Decodes hex text a digit pair at a time, the walk `decodeHex` shipped in codec 0.0.14. */
export function decodeHexOracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (text.length % 2 !== 0) return undefined
	const bytes = new Uint8Array(text.length / 2)
	for (const position of bytes.keys()) {
		const index = position * 2
		const high = HEX_NIBBLES[text.charAt(index)]
		const low = HEX_NIBBLES[text.charAt(index + 1)]
		if (high === undefined || low === undefined) return undefined
		bytes[index / 2] = (high << 4) | low
	}
	return bytes
}

/** Encodes bytes as padded Base64 a group at a time, the walk `encodeBase64` shipped in codec 0.0.14. */
export function encodeBase64Oracle(bytes: Uint8Array): string {
	const groups = Array.from({ length: Math.ceil(bytes.length / 3) }, (_, group) => {
		const index = group * 3
		const second = bytes[index + 1]
		const third = bytes[index + 2]
		const value = ((bytes[index] ?? 0) << 16) | ((second ?? 0) << 8) | (third ?? 0)
		return [
			RFC_STANDARD.charAt((value >> 18) & 0x3f),
			RFC_STANDARD.charAt((value >> 12) & 0x3f),
			second === undefined ? '=' : RFC_STANDARD.charAt((value >> 6) & 0x3f),
			third === undefined ? '=' : RFC_STANDARD.charAt(value & 0x3f),
		].join('')
	})
	return groups.join('')
}

/** Decodes padded Base64 a group at a time, the walk `decodeBase64` shipped in codec 0.0.14. */
export function decodeBase64Oracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (text.length % 4 !== 0) return undefined
	const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
	const bytes = new Uint8Array((text.length / 4) * 3 - padding)
	for (const group of Array.from({ length: text.length / 4 }).keys()) {
		const index = group * 4
		const cursor = group * 3
		const tail = text.length - index === 4 ? padding : 0
		const first = RFC_STANDARD_SEXTETS[text.charAt(index)]
		const second = RFC_STANDARD_SEXTETS[text.charAt(index + 1)]
		const third = tail === 2 ? 0 : RFC_STANDARD_SEXTETS[text.charAt(index + 2)]
		const fourth = tail === 0 ? RFC_STANDARD_SEXTETS[text.charAt(index + 3)] : 0
		if (first === undefined || second === undefined) return undefined
		if (third === undefined || fourth === undefined) return undefined
		if (tail === 2 && (second & 0x0f) !== 0) return undefined
		if (tail === 1 && (third & 0x03) !== 0) return undefined
		const value = (first << 18) | (second << 12) | (third << 6) | fourth
		bytes[cursor] = (value >> 16) & 0xff
		if (tail < 2) bytes[cursor + 1] = (value >> 8) & 0xff
		if (tail === 0) bytes[cursor + 2] = value & 0xff
	}
	return bytes
}

/** Encodes bytes as base64url by substituting into the §4 text, the walk shipped in codec 0.0.14. */
export function encodeBase64URLOracle(bytes: Uint8Array): string {
	return encodeBase64Oracle(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** Decodes base64url by substituting back into §4 text, the walk shipped in codec 0.0.14. */
export function decodeBase64URLOracle(text: string): Uint8Array<ArrayBuffer> | undefined {
	if (text.includes('+') || text.includes('/') || text.includes('=')) return undefined
	const standard = text.replaceAll('-', '+').replaceAll('_', '/')
	const remainder = standard.length % 4
	return decodeBase64Oracle(remainder === 0 ? standard : standard + '='.repeat(4 - remainder))
}

/** Measures base64url by substituting back into §4 text, the walk shipped in codec 0.0.14. */
export function measureBase64URLOracle(text: string): number | undefined {
	if (text.includes('+') || text.includes('/') || text.includes('=')) return undefined
	const standard = text.replaceAll('-', '+').replaceAll('_', '/')
	const remainder = standard.length % 4
	return measureBase64Oracle(remainder === 0 ? standard : standard + '='.repeat(4 - remainder))
}

/** Measures Base64 text a group at a time, the walk `measureBase64` shipped in codec 0.0.14. */
export function measureBase64Oracle(text: string): number | undefined {
	if (text.length % 4 !== 0) return undefined
	const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0
	for (let index = 0; index < text.length; index += 4) {
		const tail = text.length - index === 4 ? padding : 0
		const first = RFC_STANDARD_SEXTETS[text.charAt(index)]
		const second = RFC_STANDARD_SEXTETS[text.charAt(index + 1)]
		const third = tail === 2 ? 0 : RFC_STANDARD_SEXTETS[text.charAt(index + 2)]
		const fourth = tail === 0 ? RFC_STANDARD_SEXTETS[text.charAt(index + 3)] : 0
		if (first === undefined || second === undefined) return undefined
		if (third === undefined || fourth === undefined) return undefined
		if (tail === 2 && (second & 0x0f) !== 0) return undefined
		if (tail === 1 && (third & 0x03) !== 0) return undefined
	}
	return (text.length / 4) * 3 - padding
}

/** Encodes bytes as hex a byte at a time, the walk `encodeHex` shipped in codec 0.0.14. */
export function encodeHexOracle(bytes: Uint8Array): string {
	let text = ''
	for (let index = 0; index < bytes.length; index++) {
		const byte = bytes[index] ?? 0
		text += HEX_ALPHABET.charAt(byte >> 4) + HEX_ALPHABET.charAt(byte & 0x0f)
	}
	return text
}

/**
 * Carries every octet's ISO-8859-1 character, in octet order, read from the coding's own identity.
 */
export const LATIN1_OCTETS: readonly string[] = Array.from(OCTETS, (byte) =>
	String.fromCharCode(byte),
)

/**
 * Carries every octet's Windows-1252 character according to the WHATWG index, in octet order.
 *
 * The index defines an entry for every byte, so the slots this coding refuses carry their C1 control
 * here. {@link WINDOWS_1252_UNDEFINED} names them, and the sweep excludes them.
 */
export const WINDOWS_1252_OCTETS: readonly string[] = Array.from(OCTETS, (byte) =>
	WINDOWS_1252_DECODER.decode(new Uint8Array([byte])),
)

/**
 * Lists the Windows-1252 slots that name no character, written out rather than derived.
 *
 * These are the bytes `decodeWindows1252` refuses and the platform oracle admits, so they are both
 * the divergence the sweep excludes and the refusal the suite pins directly.
 */
export const WINDOWS_1252_UNDEFINED: readonly number[] = Object.freeze([
	0x81, 0x8d, 0x8f, 0x90, 0x9d,
])

/**
 * Transcribes the published Windows-1252 high band here, by hand, from the code page's own table.
 *
 * This is the second mechanism for `WINDOWS_1252_HIGH` in `src/core/constants.ts`, the way
 * {@link RFC_STANDARD} is the second mechanism for the Base64 alphabet. The platform oracle cannot
 * play that part alone: the WHATWG index defines all 256 slots, so it is silent on exactly the
 * omissions that make this code page what it is. Transcribe an entry here from the published table
 * and never from the source table — a copy of the source proves the source agrees with itself.
 *
 * Each value is the character rather than its code point, so the two tables disagree in shape as
 * well as in provenance and a digit transposed in either one reddens the comparison. The comment
 * beside each entry is the character's Unicode name, which is what a reader audits the glyph
 * against. The slots 0x81, 0x8D, 0x8F, 0x90, and 0x9D carry no entry, because the code page defines
 * none.
 */
export const WINDOWS_1252_INDEX: Readonly<Record<string, string>> = Object.freeze({
	0x80: '€', // EURO SIGN
	0x82: '‚', // SINGLE LOW-9 QUOTATION MARK
	0x83: 'ƒ', // LATIN SMALL LETTER F WITH HOOK
	0x84: '„', // DOUBLE LOW-9 QUOTATION MARK
	0x85: '…', // HORIZONTAL ELLIPSIS
	0x86: '†', // DAGGER
	0x87: '‡', // DOUBLE DAGGER
	0x88: 'ˆ', // MODIFIER LETTER CIRCUMFLEX ACCENT
	0x89: '‰', // PER MILLE SIGN
	0x8a: 'Š', // LATIN CAPITAL LETTER S WITH CARON
	0x8b: '‹', // SINGLE LEFT-POINTING ANGLE QUOTATION MARK
	0x8c: 'Œ', // LATIN CAPITAL LIGATURE OE
	0x8e: 'Ž', // LATIN CAPITAL LETTER Z WITH CARON
	0x91: '‘', // LEFT SINGLE QUOTATION MARK
	0x92: '’', // RIGHT SINGLE QUOTATION MARK
	0x93: '“', // LEFT DOUBLE QUOTATION MARK
	0x94: '”', // RIGHT DOUBLE QUOTATION MARK
	0x95: '•', // BULLET
	0x96: '–', // EN DASH
	0x97: '—', // EM DASH
	0x98: '˜', // SMALL TILDE
	0x99: '™', // TRADE MARK SIGN
	0x9a: 'š', // LATIN SMALL LETTER S WITH CARON
	0x9b: '›', // SINGLE RIGHT-POINTING ANGLE QUOTATION MARK
	0x9c: 'œ', // LATIN SMALL LIGATURE OE
	0x9e: 'ž', // LATIN SMALL LETTER Z WITH CARON
	0x9f: 'Ÿ', // LATIN CAPITAL LETTER Y WITH DIAERESIS
})

// ── The charset populations ──────────────────────────────────────────────────

/**
 * Characters spanning every UTF-8 width threshold, the BOM, and the code page's own bands.
 *
 * The thresholds are the code points where the encoded width changes — U+0000, U+007F, U+0080,
 * U+07FF, U+0800, U+FFFF, U+10000, and U+10FFFF — so a width rule that shifts by one lands on a
 * member here. U+FEFF is the BOM, carried as an ordinary character. U+0081 is a Windows-1252
 * undefined slot on the text side, U+20AC is a defined high slot, and U+00FF and U+0100 straddle
 * the Latin-1 ceiling. U+D7FF and U+E000 straddle the surrogate range: each is a well-formed
 * character one code point outside it, so a range check written with the wrong comparison refuses a
 * member here rather than passing on a population that never approaches the boundary.
 */
export const TEXT_CHARACTERS: readonly string[] = [
	'\u0000',
	'h',
	'\u007f',
	'\u0080',
	'\u0081',
	'ÿ',
	'Ā',
	'\u07ff',
	'\u0800',
	'€',
	'\ud7ff',
	'\ue000',
	'\ufeff',
	'\uffff',
	'\u{10000}',
	'\u{10ffff}',
]

/** Deduplicates the well-formed text population. */
export const TEXTS: readonly string[] = buildCodecTexts(TEXT_CHARACTERS, 3)

/** Carries ill-formed texts, each with a surrogate no coding over code points can spell. */
export const ILL_FORMED: ReadonlyArray<{ readonly text: string; readonly reason: string }> = [
	{ text: '\ud800', reason: 'a lone lead surrogate' },
	{ text: '\udfff', reason: 'a lone trail surrogate' },
	{ text: 'a\ud800', reason: 'a trailing lead surrogate' },
	{ text: '\ud800a', reason: 'a lead surrogate followed by a BMP character' },
	{ text: '\udc00\ud800', reason: 'a reversed surrogate pair' },
	{ text: '\ud800\ud800', reason: 'two lead surrogates' },
]

/**
 * Carries the UTF-8 width thresholds and the surrogate-range outer boundaries, each with the byte
 * length its code point encodes to.
 *
 * The thresholds are where the encoded width changes, so a width rule off by one lands on a row
 * here. U+D7FF and U+E000 are not thresholds: they sit one code point on either side of the
 * surrogate range, so the per-position mutation sweep driven from this table reaches the encoded
 * surrogates from a canonical neighbour rather than from a written-out refusal row.
 */
export const UTF8_BOUNDARIES: ReadonlyArray<{
	readonly point: number
	readonly width: number
	readonly reason: string
}> = [
	{ point: 0x0000, width: 1, reason: 'the first one-byte code point' },
	{ point: 0x007f, width: 1, reason: 'the last one-byte code point' },
	{ point: 0x0080, width: 2, reason: 'the first two-byte code point' },
	{ point: 0x07ff, width: 2, reason: 'the last two-byte code point' },
	{ point: 0x0800, width: 3, reason: 'the first three-byte code point' },
	{ point: 0xd7ff, width: 3, reason: 'the last code point before the surrogate range' },
	{ point: 0xe000, width: 3, reason: 'the first code point after the surrogate range' },
	{ point: 0xfeff, width: 3, reason: 'the byte order mark, carried as data' },
	{ point: 0xffff, width: 3, reason: 'the last three-byte code point' },
	{ point: 0x10000, width: 4, reason: 'the first four-byte code point' },
	{ point: 0x10ffff, width: 4, reason: 'the last code point Unicode defines' },
]

/**
 * Names UTF-8 measure vectors: one text and the wire byte length it encodes to, or `undefined`.
 *
 * The rows are written out rather than derived, so a measure that starts counting a width wrong
 * fails here as well as against the encoder.
 */
export const UTF8_MEASURES: ReadonlyArray<{
	readonly text: string
	readonly length: number | undefined
	readonly reason: string
}> = [
	{ text: '', length: 0, reason: 'the empty text' },
	{ text: 'A', length: 1, reason: 'a one-byte code point' },
	{ text: 'é', length: 2, reason: 'a two-byte code point' },
	{ text: '€', length: 3, reason: 'a three-byte code point' },
	{ text: '😀', length: 4, reason: 'a four-byte code point, spelled as a surrogate pair' },
	{ text: '\u{10000}', length: 4, reason: 'the first four-byte code point' },
	{ text: '\ud800', length: undefined, reason: 'a lone surrogate, which has no UTF-8 spelling' },
]

/**
 * Collects every text the UTF-8 measure law sweeps: the well-formed population, the ill-formed
 * rows, and one text per boundary code point.
 *
 * The sound-triple law holds over every string rather than over the admitted ones alone, so the
 * ill-formed rows are population here rather than a separate case: each one owes `undefined` on
 * both walks.
 */
export const UTF8_MEASURE_TEXTS: readonly string[] = [
	...TEXTS,
	...ILL_FORMED.map((row) => row.text),
	...UTF8_BOUNDARIES.map((row) => String.fromCodePoint(row.point)),
	...UTF8_MEASURES.map((row) => row.text),
]

/** Lists byte sequences strict UTF-8 refuses, each pinned with the rule that refuses it. */
export const UTF8_REFUSALS: ReadonlyArray<{
	readonly bytes: readonly number[]
	readonly reason: string
}> = [
	{ bytes: [0xc0, 0x80], reason: 'the overlong two-byte spelling of U+0000' },
	{ bytes: [0xc1, 0xbf], reason: 'the overlong two-byte spelling of U+007F' },
	{ bytes: [0xe0, 0x80, 0x80], reason: 'the overlong three-byte spelling of U+0000' },
	{ bytes: [0xe0, 0x9f, 0xbf], reason: 'the overlong three-byte spelling of U+07FF' },
	{ bytes: [0xf0, 0x8f, 0xbf, 0xbf], reason: 'the overlong four-byte spelling of U+FFFF' },
	{ bytes: [0xed, 0xa0, 0x80], reason: 'the encoded lead surrogate U+D800' },
	{ bytes: [0xed, 0xbf, 0xbf], reason: 'the encoded trail surrogate U+DFFF' },
	{ bytes: [0xf4, 0x90, 0x80, 0x80], reason: 'U+110000, past the last code point' },
	{ bytes: [0xe2, 0x82], reason: 'a three-byte sequence the buffer truncates' },
	{ bytes: [0xf0, 0x9f, 0x98], reason: 'a four-byte sequence the buffer truncates' },
	{ bytes: [0x80], reason: 'a continuation byte with no lead' },
	{ bytes: [0xbf], reason: 'the highest continuation byte with no lead' },
	{ bytes: [0xe2, 0x28, 0xa1], reason: 'a lead byte followed by a non-continuation' },
	{ bytes: [0xf8, 0x88, 0x80, 0x80, 0x80], reason: 'a five-byte lead the grammar dropped' },
	{ bytes: [0xff], reason: 'a byte no UTF-8 sequence contains' },
	{ bytes: [0x68, 0xc0, 0x80, 0x69], reason: 'an overlong inside otherwise valid text' },
]

/** Lists byte sequences well-formed UTF-16LE refuses, each pinned with the rule that refuses it. */
export const UTF16_REFUSALS: ReadonlyArray<{
	readonly bytes: readonly number[]
	readonly reason: string
}> = [
	{ bytes: [0x68], reason: 'an odd length, which completes no code unit' },
	{ bytes: [0x68, 0x00, 0x69], reason: 'an odd length after a whole code unit' },
	{ bytes: [0x00, 0xd8], reason: 'a lead surrogate with nothing after it' },
	{ bytes: [0xff, 0xdb], reason: 'the last lead surrogate with nothing after it' },
	{ bytes: [0x00, 0xdc], reason: 'a trail surrogate with no lead' },
	{ bytes: [0xff, 0xdf], reason: 'the last trail surrogate with no lead' },
	{ bytes: [0x00, 0xd8, 0x69, 0x00], reason: 'a lead surrogate followed by a BMP code unit' },
	{ bytes: [0x00, 0xd8, 0x00, 0xd8], reason: 'a lead surrogate followed by another lead' },
	{ bytes: [0x00, 0xdc, 0x00, 0xd8], reason: 'a reversed surrogate pair' },
	{ bytes: [0x68, 0x00, 0x00, 0xdc], reason: 'a trail surrogate after valid text' },
]

/** Texts ISO-8859-1 refuses, each carrying a code unit past its 0xFF ceiling. */
export const LATIN1_REFUSALS: ReadonlyArray<{
	readonly text: string
	readonly reason: string
}> = [
	{ text: 'Ā', reason: 'the first code point past the Latin-1 ceiling' },
	{ text: '€', reason: 'a character Windows-1252 spells but Latin-1 cannot' },
	{ text: 'hĀ', reason: 'a refused character after an admitted one' },
	{ text: '\u{10000}', reason: 'an astral character, whose surrogates both exceed 0xFF' },
	{ text: '\ud800', reason: 'a lone surrogate, which also exceeds 0xFF' },
]

/** Texts Windows-1252 refuses, each carrying a character outside the code page's image. */
export const WINDOWS_1252_REFUSALS: ReadonlyArray<{
	readonly text: string
	readonly reason: string
}> = [
	{ text: '\u0081', reason: 'a C1 control no defined slot reaches' },
	{ text: '\u009d', reason: 'another C1 control no defined slot reaches' },
	{ text: 'Ā', reason: 'a Latin Extended-A character outside the code page' },
	{ text: 'Ѐ', reason: 'a Cyrillic character outside the code page' },
	{ text: '\u{10000}', reason: 'an astral character outside the code page' },
	{ text: '\ud800', reason: 'a lone surrogate, which spells no character at all' },
	{ text: '€Ā', reason: 'a refused character after a defined high slot' },
]

/**
 * Values no bytes-side guard may narrow, none of which is a `Uint8Array`.
 *
 * The sibling view kinds and the proxy are the interesting rows. `Int8Array`, `Uint8ClampedArray`,
 * and `DataView` all pass `ArrayBuffer.isView`, so they prove the guard narrows further than that.
 * The proxy wraps a real byte array and answers true to a bare `instanceof`, so it proves the guard
 * reads an internal slot rather than a prototype chain a trap can rewrite.
 */
export const FOREIGN_BYTES: readonly unknown[] = [
	undefined,
	null,
	0,
	4,
	Number.NaN,
	true,
	{},
	[],
	[104, 105],
	'hi',
	Symbol('hi'),
	new Int8Array([104, 105]),
	new Uint8ClampedArray([104, 105]),
	new DataView(new ArrayBuffer(2)),
	new ArrayBuffer(2),
	new Proxy(new Uint8Array([104, 105]), {}),
]

// ── The UTF-8 decode differential ────────────────────────────────────────────
//
// `decodeUTF8` delegates to the host, so the shipped walk in `decodeUTF8Oracle` is held against it
// over two seeded populations, each sized to the property it serves.
//
// - The random buffers put every byte value at every position of a buffer short enough to hold any
//   width at any alignment: 4,096 buffers of 0 to 15 bytes place each of the 256 values in the
//   lead position about 16 times, so no lead class goes unread, and they cost milliseconds.
// - Uniform random bytes are refused within a few bytes, so they rarely reach a refusal with valid
//   text on both sides. The mutants do: each is a seeded well-formed text spanning every width, the
//   surrogate neighbours, and the boundary code points, encoded and then carrying one substitution,
//   insertion, deletion, or truncation. Half the substitutions and insertions draw from
//   UTF8_EDGE_BYTES, where a UTF-8 rule changes its answer. 1,024 texts of up to 24 code points
//   with 4 mutants each reach every refusal class deep in a buffer; every eighth text opens with a
//   BOM, so a decoder that strips one disagrees on that population.

/**
 * Lists texts built from surrogates: astral pairs, lone leads and trails, and pairs broken by order
 * or by a neighbour, so a code-unit walk meets each the way a code-point walk did.
 */
export const SURROGATE_TEXTS: readonly string[] = Object.freeze([
	'😀',
	'a😀b',
	'\u{10000}\u{10ffff}',
	'𐀀𐀀',
	'\ud83d',
	'\ude00',
	'\ude00\ud83d',
	'\ud83d😀',
	'😀\ude00',
	'\u{10ffff}\ud800',
	'é\udbff',
])

/** Holds the bytes where a UTF-8 rule changes its answer, so a drawn edit lands on one often. */
export const UTF8_EDGE_BYTES: readonly number[] = Object.freeze([
	0x00, 0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbf, 0xc0, 0xc1, 0xc2, 0xdf, 0xe0, 0xed, 0xef, 0xf0,
	0xf4, 0xf5, 0xff,
])

/** Holds the code point bands a drawn text spans: each UTF-8 width, split at the surrogates. */
export const UTF8_BANDS: ReadonlyArray<readonly [number, number]> = Object.freeze([
	[0x00, 0x7f],
	[0x80, 0x7ff],
	[0x800, 0xd7ff],
	[0xe000, 0xffff],
	[0x10000, 0x10ffff],
])

/** Holds the longest drawn text, in code points. */
export const UTF8_TEXT_LIMIT = 24

/** Holds the period at which a drawn text opens with a BOM. */
export const UTF8_BOM_PERIOD = 8

/**
 * Draws a code point from two draws: the first picks a band or the boundary table, the second the
 * point within it.
 */
export function drawCodePoint(selector: number, value: number): number {
	const band = UTF8_BANDS[selector % (UTF8_BANDS.length + 1)]
	if (band === undefined) return UTF8_BOUNDARIES[value % UTF8_BOUNDARIES.length]?.point ?? 0
	const [low, high] = band
	return low + (value % (high - low + 1))
}

/**
 * Draws well-formed texts of 0 to UTF8_TEXT_LIMIT code points from a seed, every
 * UTF8_BOM_PERIOD-th one opening with a BOM.
 */
export function buildUTF8Texts(seed: number, count: number): readonly string[] {
	const stride = 1 + UTF8_TEXT_LIMIT * 2
	const draws = buildDraws(seed, count * stride)
	return Array.from({ length: count }, (_, index) => {
		const cursor = index * stride
		const length = (draws[cursor] ?? 0) % (UTF8_TEXT_LIMIT + 1)
		const points = Array.from({ length }, (_point, position) =>
			drawCodePoint(draws[cursor + 1 + position * 2] ?? 0, draws[cursor + 2 + position * 2] ?? 0),
		)
		const text = String.fromCodePoint(...points)
		return index % UTF8_BOM_PERIOD === 0 ? `${BOM}${text}` : text
	})
}

/**
 * Applies one edit to a copy of the bytes: a substitution, an insertion, a deletion, or a
 * truncation, chosen by `mutation`, at the position `position` selects. The edited byte is drawn
 * from UTF8_EDGE_BYTES when `choice` is even and is `value`'s low byte otherwise.
 */
export function mutateBytes(
	base: Uint8Array,
	mutation: number,
	position: number,
	choice: number,
	value: number,
): Uint8Array<ArrayBuffer> {
	const byte =
		choice % 2 === 0 ? (UTF8_EDGE_BYTES[value % UTF8_EDGE_BYTES.length] ?? 0) : value & 0xff
	const gap = position % (base.length + 1)
	const at = base.length === 0 ? 0 : position % base.length
	const edit = base.length === 0 ? 1 : mutation % 4
	return Uint8Array.from(
		edit === 0
			? [...base.subarray(0, at), byte, ...base.subarray(at + 1)]
			: edit === 1
				? [...base.subarray(0, gap), byte, ...base.subarray(gap)]
				: edit === 2
					? [...base.subarray(0, at), ...base.subarray(at + 1)]
					: [...base.subarray(0, gap)],
	)
}

/** Encodes each text and follows its bytes with `rounds` seeded mutants of them. */
export function buildUTF8Mutants(
	texts: readonly string[],
	seed: number,
	rounds: number,
): ReadonlyArray<Uint8Array<ArrayBuffer>> {
	const draws = buildDraws(seed, texts.length * rounds * 4)
	return texts.flatMap((text, index) => {
		const base = UTF8_ENCODER.encode(text)
		return [
			base,
			...Array.from({ length: rounds }, (_, round) => {
				const cursor = (index * rounds + round) * 4
				return mutateBytes(
					base,
					draws[cursor] ?? 0,
					draws[cursor + 1] ?? 0,
					draws[cursor + 2] ?? 0,
					draws[cursor + 3] ?? 0,
				)
			}),
		]
	})
}

/** Draws buffers of 0 to `limit - 1` uniformly random bytes from a seed. */
export function buildRandomBytes(
	seed: number,
	count: number,
	limit: number,
): ReadonlyArray<Uint8Array<ArrayBuffer>> {
	const stride = limit
	const draws = buildDraws(seed, count * stride)
	return Array.from({ length: count }, (_, index) => {
		const cursor = index * stride
		const length = (draws[cursor] ?? 0) % limit
		return Uint8Array.from(
			{ length },
			(_byte, position) => (draws[cursor + 1 + position] ?? 0) & 0xff,
		)
	})
}

/** Carries the well-formed texts the seeded UTF-8 sweeps draw. */
export const UTF8_SEEDED_TEXTS: readonly string[] = buildUTF8Texts(0x75746638, 1024)

/** Carries the encoded seeded texts, each followed by four seeded mutants. */
export const UTF8_MUTANTS: ReadonlyArray<Uint8Array<ArrayBuffer>> = buildUTF8Mutants(
	UTF8_SEEDED_TEXTS,
	0x6d757461,
	4,
)

/** Holds the code units where a UTF-16 rule changes its answer, so a drawn edit lands on one often. */
export const UTF16LE_EDGE_UNITS: readonly number[] = Object.freeze([
	0x0000, 0x0041, 0xd7ff, 0xd800, 0xdbff, 0xdc00, 0xdfff, 0xe000, 0xfeff, 0xffff,
])

/**
 * Applies one edit to a copy of UTF-16LE bytes: a code unit substitution, a code unit insertion, or
 * a truncation at any byte, chosen by `mutation`, at the position `position` selects. The edited
 * unit is drawn from UTF16LE_EDGE_UNITS when `choice` is even and is `value`'s low 16 bits otherwise.
 */
export function mutateUnits(
	base: Uint8Array,
	mutation: number,
	position: number,
	choice: number,
	value: number,
): Uint8Array<ArrayBuffer> {
	const unit =
		choice % 2 === 0 ? (UTF16LE_EDGE_UNITS[value % UTF16LE_EDGE_UNITS.length] ?? 0) : value & 0xffff
	const pair = [unit & 0xff, unit >> 8]
	const units = Math.floor(base.length / 2)
	const gap = (position % (units + 1)) * 2
	const at = units === 0 ? 0 : (position % units) * 2
	const edit = units === 0 ? 1 : mutation % 3
	return Uint8Array.from(
		edit === 0
			? [...base.subarray(0, at), ...pair, ...base.subarray(at + 2)]
			: edit === 1
				? [...base.subarray(0, gap), ...pair, ...base.subarray(gap)]
				: base.subarray(0, position % (base.length + 1)),
	)
}

/** Encodes each text as UTF-16LE and follows its bytes with `rounds` seeded mutants of them. */
export function buildUTF16LEMutants(
	texts: readonly string[],
	seed: number,
	rounds: number,
): ReadonlyArray<Uint8Array<ArrayBuffer>> {
	const draws = buildDraws(seed, texts.length * rounds * 4)
	return texts.flatMap((text, index) => {
		const base = Uint8Array.from(
			{ length: text.length * 2 },
			(_byte, position) => (text.charCodeAt(position >> 1) >> ((position & 1) * 8)) & 0xff,
		)
		return [
			base,
			...Array.from({ length: rounds }, (_, round) => {
				const cursor = (index * rounds + round) * 4
				return mutateUnits(
					base,
					draws[cursor] ?? 0,
					draws[cursor + 1] ?? 0,
					draws[cursor + 2] ?? 0,
					draws[cursor + 3] ?? 0,
				)
			}),
		]
	})
}

/** Carries the UTF-16LE encodings of the seeded texts, each followed by four seeded mutants. */
export const UTF16LE_MUTANTS: ReadonlyArray<Uint8Array<ArrayBuffer>> = buildUTF16LEMutants(
	UTF8_SEEDED_TEXTS,
	0x75743136,
	4,
)

/** Carries 4,096 seeded buffers of 0 to 15 uniformly random bytes. */
export const UTF8_RANDOM: ReadonlyArray<Uint8Array<ArrayBuffer>> = buildRandomBytes(
	0x72616e64,
	4096,
	16,
)

/**
 * Pairs each refusal edge of the UTF-8 grammar with its admitted neighbour one step inside, each
 * row naming the text the admitted side spells.
 */
export const UTF8_EDGE_PAIRS: ReadonlyArray<{
	readonly admitted: readonly number[]
	readonly text: string
	readonly refused: readonly number[]
	readonly reason: string
}> = [
	{ admitted: [0xc2, 0x80], text: '\u0080', refused: [0xc1, 0xbf], reason: 'C2 and C1' },
	{
		admitted: [0xe0, 0xa0, 0x80],
		text: 'ࠀ',
		refused: [0xe0, 0x9f, 0xbf],
		reason: 'E0 A0 and E0 9F',
	},
	{
		admitted: [0xed, 0x9f, 0xbf],
		text: '퟿',
		refused: [0xed, 0xa0, 0x80],
		reason: 'ED 9F and ED A0',
	},
	{
		admitted: [0xf0, 0x90, 0x80, 0x80],
		text: '\u{10000}',
		refused: [0xf0, 0x8f, 0xbf, 0xbf],
		reason: 'F0 90 and F0 8F',
	},
	{
		admitted: [0xf4, 0x8f, 0xbf, 0xbf],
		text: '\u{10ffff}',
		refused: [0xf4, 0x90, 0x80, 0x80],
		reason: 'F4 8F and F4 90',
	},
]

/** Lists each width's sequence cut short at the buffer's end, after an admitted byte. */
export const UTF8_TRUNCATIONS: ReadonlyArray<{
	readonly bytes: readonly number[]
	readonly reason: string
}> = [
	{ bytes: [0x68, 0xc2], reason: 'a two-byte sequence missing one byte' },
	{ bytes: [0x68, 0xe2], reason: 'a three-byte sequence missing two bytes' },
	{ bytes: [0x68, 0xe2, 0x82], reason: 'a three-byte sequence missing one byte' },
	{ bytes: [0x68, 0xf0], reason: 'a four-byte sequence missing three bytes' },
	{ bytes: [0x68, 0xf0, 0x9f], reason: 'a four-byte sequence missing two bytes' },
	{ bytes: [0x68, 0xf0, 0x9f, 0x98], reason: 'a four-byte sequence missing one byte' },
]

/** Lists code points a decoder could mistake for a signal, each with the bytes that spell it. */
export const UTF8_KEPT: ReadonlyArray<{
	readonly bytes: readonly number[]
	readonly text: string
	readonly reason: string
}> = [
	{ bytes: [0x00], text: '\u0000', reason: 'U+0000, which a C string reads as its end' },
	{ bytes: [0xef, 0xbf, 0xbe], text: '￾', reason: 'U+FFFE, the byte-swapped BOM' },
	{ bytes: [0xef, 0xbf, 0xbf], text: '￿', reason: 'U+FFFF, the last noncharacter of the BMP' },
]

/**
 * Holds bytes over a buffer the caller supplies, with a `slice` that throws, so a test reads whether
 * a decoder copies the view without reaching a hook the caller can override.
 */
export class SlicelessBytes extends Uint8Array<ArrayBufferLike> {
	constructor(buffer: ArrayBufferLike, values: readonly number[]) {
		super(buffer, 0, values.length)
		this.set(values)
	}

	override slice(): Uint8Array<ArrayBuffer> {
		throw new Error('slice reached')
	}
}

/**
 * Builds the copy a species-aware copy constructs, shrinking the source buffer to 1 byte before it
 * allocates, the way a hook a caller supplies can.
 */
export class ShrinkingCopy extends Uint8Array {
	constructor(buffer: ArrayBuffer, length: number) {
		buffer.resize(1)
		super(length)
	}
}

/**
 * Builds a length-tracking view over a resizable buffer holding `values`, whose species constructor
 * is {@link ShrinkingCopy} bound to that buffer, so a copy through `slice` shrinks the source first.
 */
export function createShrinkingBytes(values: readonly number[]): Uint8Array<ArrayBuffer> {
	const buffer = new ArrayBuffer(values.length, { maxByteLength: values.length * 2 })
	const bytes = new Uint8Array(buffer)
	bytes.set(values)
	Object.defineProperty(bytes, 'constructor', {
		value: { [Symbol.species]: ShrinkingCopy.bind(null, buffer) },
	})
	return bytes
}

/**
 * Builds the views a resizable buffer leaves with a length of 0 after holding `values`: one whose
 * buffer was transferred away, one an offset left out of bounds after a shrink, and a fixed-length
 * one over a buffer shrunk below it.
 */
export function createEmptiedViews(values: readonly number[]): ReadonlyArray<{
	readonly view: Uint8Array<ArrayBuffer>
	readonly reason: string
}> {
	const detached = new ArrayBuffer(values.length, { maxByteLength: values.length * 2 })
	const offset = new ArrayBuffer(values.length, { maxByteLength: values.length * 2 })
	const fixed = new ArrayBuffer(values.length, { maxByteLength: values.length * 2 })
	const views = [
		{ view: new Uint8Array(detached), reason: 'a view whose resizable buffer was transferred' },
		{ view: new Uint8Array(offset, 2), reason: 'an offset view a shrink left out of bounds' },
		{
			view: new Uint8Array(fixed, 0, values.length),
			reason: 'a fixed-length view over a buffer shrunk below it',
		},
	]
	for (const entry of views) entry.view.set(values.slice(entry.view.byteOffset))
	detached.transfer()
	offset.resize(1)
	fixed.resize(2)
	return views
}

// ── The UTF-8 bench fixtures ─────────────────────────────────────────────────
//
// The cost cases `tests/src/core/helpers.bench.ts` reads. The mixed text is mostly ASCII with 2-,
// 3-, and 4-byte runs, the shape of a JSON tokenizer file, and about 2 MB at UTF8_BENCH_RUNS runs.
// The short texts are 1 to 23 characters, the shape of a vocabulary's tokens, at the call count a
// model load makes.

/** Holds the run count that puts the mixed bench text at about 2 MB. */
export const UTF8_BENCH_RUNS = 85_000

/** Holds the short-text count, which matches the decode calls of a model load's vocabulary. */
export const UTF8_BENCH_STRINGS = 100_000

/** Holds the code point range each run kind draws from: ASCII, 2-byte, 3-byte, and 4-byte. */
export const UTF8_BENCH_RANGES: ReadonlyArray<readonly [number, number]> = Object.freeze([
	[0x20, 0x7e],
	[0x400, 0x4ff],
	[0x4e00, 0x9fff],
	[0x1f300, 0x1faff],
])

/**
 * Draws a run of characters from a range of {@link UTF8_BENCH_RANGES}: 85 in 100 runs are ASCII of
 * 4 to 48 characters, and the rest are 2-, 3-, or 4-byte runs of 1 to 12 characters.
 */
export function drawBenchRun(kind: number, length: number, start: number): string {
	const pick = kind % 100
	const range = UTF8_BENCH_RANGES[pick < 85 ? 0 : pick < 93 ? 1 : pick < 98 ? 2 : 3] ?? [0x20, 0x7e]
	const [low, high] = range
	const count = pick < 85 ? 4 + (length % 45) : 1 + (length % 12)
	return String.fromCodePoint(
		...Array.from({ length: count }, (_, index) => low + ((start + index * 7) % (high - low + 1))),
	)
}

/** Draws the mixed bench text: `runs` seeded runs, joined. */
export function buildBenchText(runs: number, seed: number): string {
	const draws = buildDraws(seed, runs * 3)
	return Array.from({ length: runs }, (_, index) =>
		drawBenchRun(draws[index * 3] ?? 0, draws[index * 3 + 1] ?? 0, draws[index * 3 + 2] ?? 0),
	).join('')
}

// ── The charset bench fixtures ───────────────────────────────────────────────
//
// The cases `tests/src/core/helpers.bench.ts` reads for the charset faces: each reads its factor on
// one input of CHARSET_BENCH_SIZE bytes or code units, and its short-input answers on
// CHARSET_SHORT_COUNT inputs of 8 to 64 bytes.

/** Holds the input size, in bytes or code units, at which each charset bench case reads its factor. */
export const CHARSET_BENCH_SIZE = 4_000_000

/** Holds the count of short inputs one pass of a short charset bench case walks. */
export const CHARSET_SHORT_COUNT = 20_000

/** Draws one seeded byte from a draw, never one of the undefined Windows-1252 slots. */
export function drawDefinedByte(draw: number): number {
	const byte = (draw >>> 8) & 0xff
	return WINDOWS_1252_UNDEFINED.includes(byte) ? 0x41 : byte
}

/** Draws `length` seeded bytes, none an undefined Windows-1252 slot, so every charset face admits them. */
export function buildCharsetBytes(length: number, seed: number): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(buildDraws(seed, length), drawDefinedByte)
}

/** Draws `count` seeded buffers of 8 to 64 bytes, none an undefined Windows-1252 slot. */
export function buildShortBytes(
	count: number,
	seed: number,
): ReadonlyArray<Uint8Array<ArrayBuffer>> {
	const stride = 65
	const draws = buildDraws(seed, count * stride)
	return Array.from({ length: count }, (_, index) => {
		const cursor = index * stride
		const length = 8 + ((draws[cursor] ?? 0) % 57)
		return Uint8Array.from({ length }, (_byte, position) =>
			drawDefinedByte(draws[cursor + 1 + position] ?? 0),
		)
	})
}

/** Draws short bench texts of 1 to 23 characters: 7 in 10 ASCII, 2 in 10 2-byte, 1 in 10 3-byte. */
export function buildBenchStrings(count: number, seed: number): readonly string[] {
	const draws = buildDraws(seed, count * 3)
	return Array.from({ length: count }, (_, index) => {
		const mix = (draws[index * 3 + 1] ?? 0) % 10
		const [low, high] = UTF8_BENCH_RANGES[mix < 7 ? 0 : mix < 9 ? 1 : 2] ?? [0x20, 0x7e]
		const start = draws[index * 3 + 2] ?? 0
		return String.fromCodePoint(
			...Array.from(
				{ length: 1 + ((draws[index * 3] ?? 0) % 23) },
				(_character, position) => low + ((start + position * 5) % (high - low + 1)),
			),
		)
	})
}
