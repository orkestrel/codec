# codec performance campaign

## Goal

Make every `@orkestrel/codec` export run at a cost linear in its input with a host-native constant, keeping each face's answers byte for byte, so a consumer such as `@orkestrel/msg` can decode a multi-megabyte attachment through codec instead of beside it.

**Exit criterion.** Every row of § Claims is closed (implemented, retained, or excluded with its reason), each rewritten export answers what its 0.0.14 walk answers under the suite's oracle sweeps, no finding stands above § Release bar, the § Performance bar holds in an interleaved comparison against 5de538a, and the release chain passes in a fresh clone of the accepted commit.

## Repositories

- `@orkestrel/codec`, https://github.com/orkestrel/codec: the package under work.
- `@orkestrel/msg`, https://github.com/orkestrel/msg: the consumer that opened this campaign. It adopts the release after it publishes.

## Governing skills

- `orkestrel-harden` governs every unit: the hardening and equivalence references, and `methods.md` § Select the method rows "Benchmark on a loaded host" and "Parser receiving untrusted text".
- `orkestrel-falsify` governs the audit round on the integrated result.
- `orkestrel-publish` governs the release, which waits for the user's one-time code.

## Bounds

- Contract: the 25 exported functions and `BOM`, their TSDoc, and `guides/codec.md`. Every answer stays what 0.0.14 answers: the same bytes, the same text, the same `undefined`, for every input.
- Hosts: Node 22.12 or later and the browsers the `core` environment serves. `decodeUTF8` already requires a host `TextDecoder` that supports `fatal` (`tmp/units/perf-evidence.md` § Node build support); a route that adds a host requirement beyond that one is a design decision with its evidence.
- Inputs are untrusted: a malformed input ends in `undefined` or `false`, never a throw, a hang, or a superlinear cost.
- Out of bounds: a lenient door, an added face, an added measure, and the TC39 `Uint8Array` base64 and hex methods, which Node 22 lacks and whose semantics admit input codec refuses.

## Claims

The design round rules each row. Evidence is `tmp/units/perf-evidence.md`.

| Row | Capability | Ruling | Unit | Evidence |
| --- | ---------- | ------ | ---- | -------- |
| P1 | RFC 4648 §4: `encodeBase64`, `decodeBase64`, `measureBase64`, `isBase64` in counted walks over code tables | open | | Census; Floors |
| P2 | RFC 4648 §5: `encodeBase64URL`, `decodeBase64URL`, `measureBase64URL`, `isBase64URL` walking the url alphabet directly rather than substituting through §4 | open | | Census |
| P3 | RFC 4648 §8: `encodeHex`, `decodeHex`, `measureHex`, `isHex` | open | | Census; Floors |
| P4 | `encodeUTF8` onto the host `TextEncoder` after `isWellFormed` | open | | Floors; Host decoder readings |
| P5 | ISO-8859-1: `encodeLatin1`, `decodeLatin1`, `isLatin1` | open | | Floors |
| P6 | Windows-1252: `encodeWindows1252`, `decodeWindows1252`, `isWindows1252`, pure walk or host decoder | open | | Floors; Host decoder readings; Node build support |
| P7 | UTF-16LE: `encodeUTF16LE`, `decodeUTF16LE` onto the host fatal decoder or a walk, `isUTF16LE` | open | | Floors; Host decoder readings |
| P8 | Each guard asks its partial function or its measure, and what each allocates | open | | Census (`is*` rows) |
| P9 | The guide's host statement ("Every function but `decodeUTF8` is pure ES") and § Where this package parts from WHATWG | open | | Node build support |
| P10 | Proof: each 0.0.14 walk kept as a test oracle beside the rewritten export, with bench cases in `tests/src/core/helpers.bench.ts` | open | | the `decodeUTF8Oracle` precedent |

## Performance bar

The bar reads each rewritten export at 4,000,000 bytes or code units in an interleaved comparison against the 5de538a build with identical-side calibration (`orkestrel-harden` § Scripts, `interleave.ts`). The design round sets the factor per row from § Floors; `decodeUTF8`, `isUTF8`, and `measureUTF8` stay no slower beyond the calibrated spread.

## Release bar

A finding outside the claims blocks the release when it:

- changes any answer an export gives for any input;
- lets any input throw, hang, or cost superlinear time or memory;
- makes a guide sentence or a TSDoc block false;
- slows a row below its performance bar.

Every other finding enters § Deferrals.

## Stops

- The design round runs once, on one brief. Reopen trigger: the user's ruling.
- Each unit takes one fix round. Reopen trigger: a fix round that closes its findings without adding a mechanism.
- Cost work stops at the performance bar. Reopen trigger: a consumer reading over the bar.

## Deferrals

| Deferral | Reopen trigger |
| -------- | -------------- |
| `@orkestrel/server` pins `^0.0.13` in its local checkout | the server visit that adopts codec 0.0.15 |

## Open decisions

None recorded.

## State

- 5de538a adopts scaffold 0.0.154 and test 0.0.54; the release chain passes on that tree (`tmp/units/adopt-chain`).
- Census and floors read 2026-12-03 on the 5de538a build.

## Sequence

1. Design round: one subjective and one objective lane on one brief, blind to each other; reconcile into rulings, units, owned files, and bars.
2. Implement the units, each export against its 0.0.14 oracle, then measure.
3. Falsify round, release chain in a fresh clone, release on the user's one-time code, then msg adopts.
