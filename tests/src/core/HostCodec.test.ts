import { describe, expect, it } from 'vitest'
import { requireValue } from '@orkestrel/test'
import {
	BASE64_ALPHABET,
	BASE64_URL_ALPHABET,
	BASE64_URL_VALUES,
	BASE64_VALUES,
	decodeLatin1,
	decodeUTF8,
	decodeUTF16LE,
	decodeWindows1252,
	encodeBase64,
	encodeBase64URL,
	encodeHex,
	encodeUTF8,
	HEX_ALPHABET,
	HostCodec,
	UTF8_ENCODE_LIMIT,
	WINDOWS_1252_BYTES,
	WINDOWS_1252_HIGH,
} from '@src/core'

describe('shared TextDecoder streaming state controls', () => {
	it('fails a subsequent UTF-8 call after an unclosed streaming chunk on a shared fatal decoder', () => {
		const shared = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

		expect(shared.decode(new Uint8Array([0xe2, 0x82]), { stream: true })).toBe('')
		expect(() => shared.decode(new Uint8Array([0x68, 0x69]))).toThrow(TypeError)
	})

	it('merges an unclosed UTF-8 streaming lead byte with the next caller continuation byte', () => {
		const shared = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

		expect(shared.decode(new Uint8Array([0xc2]), { stream: true })).toBe('')
		expect(shared.decode(new Uint8Array([0xac]))).toBe('¬')
	})

	it('fails a subsequent UTF-16LE call after an unclosed streaming lead surrogate on a shared fatal decoder', () => {
		const shared = new TextDecoder('utf-16le', { fatal: true, ignoreBOM: true })

		expect(shared.decode(new Uint8Array([0x00, 0xd8]), { stream: true })).toBe('')
		expect(() => shared.decode(new Uint8Array([0x68, 0x00]))).toThrow(TypeError)
	})

	it('corrupts a subsequent non-fatal UTF-8 call after an unclosed streaming chunk', () => {
		const shared = new TextDecoder('utf-8', { fatal: false, ignoreBOM: true })

		expect(shared.decode(new Uint8Array([0xe2, 0x82]), { stream: true })).toBe('')
		expect(shared.decode(new Uint8Array([0x61]))).toBe('\ufffda')
	})
})

describe('HostCodec containment and barrel surface', () => {
	it('omits mutable host instances from the core barrel while exporting the immutable constants', async () => {
		const barrel = await import('@src/core')
		const keys = Object.keys(barrel)

		expect(keys).not.toContain('UTF8_DECODER')
		expect(keys).not.toContain('UTF16LE_DECODER')
		expect(keys).not.toContain('UTF8_ENCODER')
		expect(BASE64_ALPHABET).toHaveLength(64)
		expect(BASE64_URL_ALPHABET).toHaveLength(64)
		expect(BASE64_VALUES).toHaveLength(256)
		expect(BASE64_URL_VALUES).toHaveLength(256)
		expect(HEX_ALPHABET).toHaveLength(16)
		expect(UTF8_ENCODE_LIMIT).toBe(43)
		expect(Object.isFrozen(WINDOWS_1252_HIGH)).toBe(true)
		expect(Object.isFrozen(WINDOWS_1252_BYTES)).toBe(true)
	})

	it('freezes HostCodec and its prototype with exact member names', () => {
		expect(Object.isFrozen(HostCodec)).toBe(true)
		expect(Object.isFrozen(HostCodec.prototype)).toBe(true)
		expect(Object.getOwnPropertyNames(HostCodec.prototype).sort()).toStrictEqual([
			'constructor',
			'decode',
			'encode',
		])
		const decodeDescriptor = Object.getOwnPropertyDescriptor(HostCodec.prototype, 'decode')
		const encodeDescriptor = Object.getOwnPropertyDescriptor(HostCodec.prototype, 'encode')
		expect(decodeDescriptor?.writable).toBe(false)
		expect(decodeDescriptor?.configurable).toBe(false)
		expect(encodeDescriptor?.writable).toBe(false)
		expect(encodeDescriptor?.configurable).toBe(false)
	})

	it('resists TextDecoder, TextEncoder, and Reflect.apply prototype tampering', () => {
		const decodeDescriptor = requireValue(
			Object.getOwnPropertyDescriptor(TextDecoder.prototype, 'decode'),
			'Missing TextDecoder.prototype.decode descriptor',
		)
		const encodeDescriptor = requireValue(
			Object.getOwnPropertyDescriptor(TextEncoder.prototype, 'encode'),
			'Missing TextEncoder.prototype.encode descriptor',
		)
		const applyDescriptor = requireValue(
			Object.getOwnPropertyDescriptor(Reflect, 'apply'),
			'Missing Reflect.apply descriptor',
		)
		const codec = new HostCodec()
		const shortText = 'hi 😀'
		const longText = 'hi 😀'.repeat(20)
		const expectedShort = codec.encode(shortText)
		const expectedLong = codec.encode(longText)

		try {
			Reflect.defineProperty(TextDecoder.prototype, 'decode', {
				configurable: true,
				writable: true,
				value: () => {
					throw new Error('tampered TextDecoder.prototype.decode')
				},
			})
			Reflect.defineProperty(TextEncoder.prototype, 'encode', {
				configurable: true,
				writable: true,
				value: () => {
					throw new Error('tampered TextEncoder.prototype.encode')
				},
			})
			Reflect.defineProperty(Reflect, 'apply', {
				configurable: true,
				writable: true,
				value: () => {
					throw new Error('tampered Reflect.apply')
				},
			})

			expect(codec.decode(new Uint8Array([104, 105]))).toBe('hi')
			expect(codec.decode(new Uint8Array([104, 0, 105, 0]), 'utf-16le')).toBe('hi')
			expect(codec.encode(shortText)).toStrictEqual(expectedShort)
			expect(codec.encode(longText)).toStrictEqual(expectedLong)
			expect(decodeUTF8(new Uint8Array([104, 105]))).toBe('hi')
			expect(decodeUTF16LE(new Uint8Array([104, 0, 105, 0]))).toBe('hi')
			expect(encodeUTF8(shortText)).toStrictEqual(expectedShort)
			expect(encodeUTF8(longText)).toStrictEqual(expectedLong)
			expect(encodeBase64(new Uint8Array([104, 105]))).toBe('aGk=')
			expect(encodeBase64URL(new Uint8Array([104, 105]))).toBe('aGk')
			expect(encodeHex(new Uint8Array([0xab]))).toBe('ab')
			expect(decodeLatin1(new Uint8Array([104, 105]))).toBe('hi')
			expect(decodeWindows1252(new Uint8Array([0x80]))).toBe('€')
		} finally {
			Reflect.defineProperty(TextDecoder.prototype, 'decode', decodeDescriptor)
			Reflect.defineProperty(TextEncoder.prototype, 'encode', encodeDescriptor)
			Reflect.defineProperty(Reflect, 'apply', applyDescriptor)
		}
	})

	it.for([
		{ label: 'returns true', stub: () => true },
		{ label: 'returns false', stub: () => false },
		{
			label: 'throws',
			stub: () => {
				throw new Error('tampered String.prototype.isWellFormed')
			},
		},
	])(
		'refuses lone surrogates across HostCodec.encode and both encodeUTF8 paths when String.prototype.isWellFormed $label',
		({ stub }) => {
			const stringPrototype = String.prototype
			const isWellFormedDescriptor = requireValue(
				Object.getOwnPropertyDescriptor(stringPrototype, 'isWellFormed'),
				'Missing String.prototype.isWellFormed descriptor',
			)
			const codec = new HostCodec()
			const shortValid = 'hi 😀'
			const longValid = 'hi 😀'.repeat(20)
			const expectedShort = codec.encode(shortValid)
			const expectedLong = codec.encode(longValid)

			try {
				Reflect.defineProperty(stringPrototype, 'isWellFormed', {
					configurable: true,
					writable: true,
					value: stub,
				})

				expect(codec.encode('\ud800')).toBeUndefined()
				expect(codec.encode('\udc00')).toBeUndefined()
				expect(codec.encode('\udc00\ud800')).toBeUndefined()
				expect(encodeUTF8('\ud800')).toBeUndefined()
				expect(encodeUTF8('\udbff')).toBeUndefined()
				expect(encodeUTF8('\ud800a')).toBeUndefined()
				expect(encodeUTF8('\udc00')).toBeUndefined()
				expect(encodeUTF8('\udfff')).toBeUndefined()
				expect(encodeUTF8('a\udc00')).toBeUndefined()
				expect(encodeUTF8('\udc00\ud800')).toBeUndefined()
				expect(encodeUTF8('\ud800'.repeat(50))).toBeUndefined()
				expect(encodeUTF8(shortValid)).toStrictEqual(expectedShort)
				expect(encodeUTF8(longValid)).toStrictEqual(expectedLong)
				expect(codec.encode(shortValid)).toStrictEqual(expectedShort)
				expect(codec.encode(longValid)).toStrictEqual(expectedLong)
			} finally {
				Reflect.defineProperty(stringPrototype, 'isWellFormed', isWellFormedDescriptor)
			}
		},
	)

	it('copies resizable and shared buffers without invoking ArrayBuffer Symbol.species', () => {
		const speciesDescriptor = requireValue(
			Object.getOwnPropertyDescriptor(ArrayBuffer, Symbol.species),
			'Missing ArrayBuffer[Symbol.species] descriptor',
		)
		const codec = new HostCodec()
		const resizableUTF8 = new ArrayBuffer(4, { maxByteLength: 8 })
		const resizableUTF8View = new Uint8Array(resizableUTF8, 1, 2)
		resizableUTF8View.set([104, 105])

		const resizableUTF16 = new ArrayBuffer(6, { maxByteLength: 12 })
		const resizableUTF16View = new Uint8Array(resizableUTF16, 2, 4)
		resizableUTF16View.set([104, 0, 105, 0])

		const sharedUTF8 = new SharedArrayBuffer(4)
		const sharedUTF8View = new Uint8Array(sharedUTF8, 1, 2)
		sharedUTF8View.set([104, 105])

		const sharedUTF16 = new SharedArrayBuffer(6)
		const sharedUTF16View = new Uint8Array(sharedUTF16, 2, 4)
		sharedUTF16View.set([104, 0, 105, 0])

		try {
			Reflect.defineProperty(ArrayBuffer, Symbol.species, {
				configurable: true,
				get: () => {
					throw new Error('unexpected ArrayBuffer Symbol.species read')
				},
			})

			expect(codec.decode(resizableUTF8View, 'utf-8')).toBe('hi')
			expect(codec.decode(resizableUTF16View, 'utf-16le')).toBe('hi')
			expect(codec.decode(sharedUTF8View, 'utf-8')).toBe('hi')
			expect(codec.decode(sharedUTF16View, 'utf-16le')).toBe('hi')
		} finally {
			Reflect.defineProperty(ArrayBuffer, Symbol.species, speciesDescriptor)
		}
	})

	it('returns undefined without throwing for non-Uint8Array, non-string, odd UTF-16LE, and unsupported encoding inputs', () => {
		const codec = new HostCodec()
		const malformedBytes: readonly unknown[] = [
			'hi',
			null,
			undefined,
			42,
			new Uint16Array([104, 105]),
			new Int8Array([104, 105]),
			{ length: 2, 0: 104, 1: 105 },
		]
		for (const input of malformedBytes) {
			expect(Reflect.apply(codec.decode, codec, [input])).toBeUndefined()
			expect(Reflect.apply(codec.decode, codec, [input, 'utf-16le'])).toBeUndefined()
		}

		const malformedTexts: readonly unknown[] = [
			42,
			null,
			undefined,
			true,
			new Uint8Array([104, 105]),
			Object.create(null),
		]
		for (const input of malformedTexts) {
			expect(Reflect.apply(codec.encode, codec, [input])).toBeUndefined()
		}
		expect(Reflect.apply(codec.encode, codec, [{ toString: () => 'hi' }])).toBeUndefined()

		expect(codec.decode(new Uint8Array([104]), 'utf-16le')).toBeUndefined()
		expect(codec.decode(new Uint8Array([104, 0, 105]), 'utf-16le')).toBeUndefined()
		expect(
			Reflect.apply(codec.decode, codec, [new Uint8Array([104, 105]), 'latin1']),
		).toBeUndefined()
		expect(
			Reflect.apply(codec.decode, codec, [new Uint8Array([104, 105]), 'utf-16be']),
		).toBeUndefined()
		expect(Reflect.apply(codec.decode, codec, [new Uint8Array([104, 105]), ''])).toBeUndefined()
		expect(Reflect.apply(codec.decode, codec, [new Uint8Array([104, 105]), 123])).toBeUndefined()
	})

	it('recovers cleanly after truncated UTF-8 and UTF-16LE refusals', () => {
		const codec = new HostCodec()

		expect(codec.decode(new Uint8Array([0xe2, 0x82]), 'utf-8')).toBeUndefined()
		expect(codec.decode(new Uint8Array([0x68, 0x69]), 'utf-8')).toBe('hi')
		expect(codec.decode(new Uint8Array([0xac]), 'utf-8')).toBeUndefined()

		expect(codec.decode(new Uint8Array([0x00, 0xd8]), 'utf-16le')).toBeUndefined()
		expect(codec.decode(new Uint8Array([0x68, 0x00]), 'utf-16le')).toBe('h')
		expect(codec.decode(new Uint8Array([0x00, 0xdc]), 'utf-16le')).toBeUndefined()

		expect(codec.decode(new Uint8Array(0), 'utf-8')).toBe('')
		expect(codec.decode(new Uint8Array(0), 'utf-16le')).toBe('')

		const detached = new ArrayBuffer(4)
		const detachedView = new Uint8Array(detached)
		detached.transfer()
		expect(codec.decode(detachedView, 'utf-8')).toBe('')
		expect(codec.decode(detachedView, 'utf-16le')).toBe('')
	})

	it('returns non-empty canonical output across all four total codings for non-empty valid byte inputs', () => {
		const bytes = new Uint8Array([104, 105, 0xfb, 0xff])

		expect(encodeBase64(bytes)).toBe('aGn7/w==')
		expect(encodeBase64URL(bytes)).toBe('aGn7_w')
		expect(encodeHex(bytes)).toBe('6869fbff')
		expect(decodeLatin1(bytes)).toBe('hi\u00fb\u00ff')
	})

	it('encodes boundary BMP and astral characters on the short UTF-8 path', () => {
		expect(encodeUTF8('\u007f')).toStrictEqual(new Uint8Array([0x7f]))
		expect(encodeUTF8('\u0080')).toStrictEqual(new Uint8Array([0xc2, 0x80]))
		expect(encodeUTF8('\u07ff')).toStrictEqual(new Uint8Array([0xdf, 0xbf]))
		expect(encodeUTF8('\u0800')).toStrictEqual(new Uint8Array([0xe0, 0xa0, 0x80]))
		expect(encodeUTF8('\ud7ff')).toStrictEqual(new Uint8Array([0xed, 0x9f, 0xbf]))
		expect(encodeUTF8('\ue000')).toStrictEqual(new Uint8Array([0xee, 0x80, 0x80]))
		expect(encodeUTF8('\ud800\udc00')).toStrictEqual(new Uint8Array([0xf0, 0x90, 0x80, 0x80]))
		expect(encodeUTF8('\udbff\udfff')).toStrictEqual(new Uint8Array([0xf4, 0x8f, 0xbf, 0xbf]))
		expect(encodeUTF8('\ud800\ud7ff')).toBeUndefined()
		expect(encodeUTF8('\ud800\ue000')).toBeUndefined()
		expect(encodeUTF8('\ud7ff\udc00')).toBeUndefined()
		expect(encodeUTF8('\ue000\udc00')).toBeUndefined()
	})
})
