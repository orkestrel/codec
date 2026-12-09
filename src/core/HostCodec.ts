import type { HostCodecInterface } from './types.js'
import {
	INTRINSICS,
	isArrayBuffer,
	isObject,
	isString,
	isUint8Array,
	pinMembers,
} from '@orkestrel/contract'

/**
 * Wraps the host UTF-8 and UTF-16LE decoder and encoder instances in private static slots so
 * callers cannot reach their streaming state or tamper with their prototype methods.
 *
 * @remarks
 * Every host primitive, prototype method, and getter — including the `TextDecoder.prototype.decode`
 * method, the `TextEncoder.prototype.encode` method, the `String.prototype.isWellFormed` method,
 * the `Uint8Array.prototype.set` method, the `TypedArray.prototype.length` getter and
 * `TypedArray.prototype.buffer` getter, and the `ArrayBuffer.prototype.resizable` getter — is
 * captured at module load and invoked through the `INTRINSICS.reflect.apply` helper inside a
 * non-throwing boundary. Neither decoder ever receives the `{ stream: true }` option, so no call
 * leaves trailing state. Both the prototype and the class constructor are frozen after member
 * pinning.
 *
 * @example
 * ```ts
 * import { HostCodec } from '@orkestrel/codec'
 *
 * const codec = new HostCodec()
 * codec.decode(new Uint8Array([104, 105])) // 'hi'
 * codec.decode(new Uint8Array([104, 0, 105, 0]), 'utf-16le') // 'hi'
 * codec.encode('hi') // Uint8Array [104, 105]
 * ```
 */
export class HostCodec implements HostCodecInterface {
	static readonly #apply = INTRINSICS.reflect.apply
	static readonly #describe = INTRINSICS.reflect.describe
	static readonly #empty: readonly [] = INTRINSICS.freeze([])
	static readonly #utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
	static readonly #utf16le = new TextDecoder('utf-16le', { fatal: true, ignoreBOM: true })
	static readonly #encoder = new TextEncoder()
	static readonly #decode = TextDecoder.prototype.decode
	static readonly #encode = TextEncoder.prototype.encode
	static readonly #isWellFormed = String.prototype.isWellFormed
	static readonly #uint8Array = Uint8Array
	static readonly #uint8Set = Uint8Array.prototype.set
	static readonly #arrayBuffer = ArrayBuffer
	static readonly #typedArrayProto: unknown = INTRINSICS.prototype(Uint8Array.prototype)
	static readonly #typedArrayLength = isObject(HostCodec.#typedArrayProto)
		? HostCodec.#describe(HostCodec.#typedArrayProto, 'length')?.get
		: undefined
	static readonly #typedArrayBuffer = isObject(HostCodec.#typedArrayProto)
		? HostCodec.#describe(HostCodec.#typedArrayProto, 'buffer')?.get
		: undefined
	static readonly #arrayBufferResizable = HostCodec.#describe(
		HostCodec.#arrayBuffer.prototype,
		'resizable',
	)?.get

	decode(bytes: Uint8Array, encoding: 'utf-8' | 'utf-16le' = 'utf-8'): string | undefined {
		if (!isUint8Array(bytes)) return undefined
		if (encoding !== 'utf-8' && encoding !== 'utf-16le') return undefined
		const getLength = HostCodec.#typedArrayLength
		const getBuffer = HostCodec.#typedArrayBuffer
		const getResizable = HostCodec.#arrayBufferResizable
		if (getLength === undefined || getBuffer === undefined || getResizable === undefined) {
			return undefined
		}
		try {
			const length: unknown = HostCodec.#apply(getLength, bytes, HostCodec.#empty)
			if (typeof length !== 'number') return undefined
			if (encoding === 'utf-16le' && length % 2 !== 0) return undefined
			if (length === 0) return ''
			const buffer: unknown = HostCodec.#apply(getBuffer, bytes, HostCodec.#empty)
			const standard =
				isArrayBuffer(buffer) && HostCodec.#apply(getResizable, buffer, HostCodec.#empty) === false
			const view = standard ? bytes : HostCodec.#copy(bytes, length)
			const decoder = encoding === 'utf-8' ? HostCodec.#utf8 : HostCodec.#utf16le
			return HostCodec.#apply(HostCodec.#decode, decoder, [view])
		} catch {
			return undefined
		}
	}

	encode(text: string): Uint8Array<ArrayBuffer> | undefined {
		if (!isString(text)) return undefined
		try {
			if (!HostCodec.#apply(HostCodec.#isWellFormed, text, HostCodec.#empty)) return undefined
			return HostCodec.#apply(HostCodec.#encode, HostCodec.#encoder, [text])
		} catch {
			return undefined
		}
	}

	static #copy(bytes: Uint8Array, length: number): Uint8Array<ArrayBuffer> {
		const copy = new HostCodec.#uint8Array(length)
		HostCodec.#apply(HostCodec.#uint8Set, copy, [bytes])
		return copy
	}

	static {
		pinMembers(HostCodec.prototype, 'HostCodec')
		INTRINSICS.freeze(HostCodec.prototype)
		INTRINSICS.freeze(HostCodec)
	}
}
