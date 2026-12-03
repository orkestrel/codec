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

- Contract: the 25 exported functions and `BOM`, their TSDoc, and `guides/codec.md`. Every answer stays what 0.0.14 answers: the same bytes, the same text, the same `undefined`, for every input, with two ruled exceptions. A view whose own `Symbol.iterator` is replaced, detached, or shrunk decodes its indexed bytes through `decodeLatin1`, `decodeWindows1252`, and `isWindows1252`, because 0.0.14 reads the caller's iterator there and so admits a throw and a hang (the `encodeHex` 0.0.13 precedent). A `Proxy` over a typed array lacks the view slot every host API reads and is outside the input domain, as it has been for `decodeUTF8` since 0.0.13; the guards refuse it without throwing through `isUint8Array`. A view whose own `length` the caller redefines is outside the input domain, because 0.0.14 itself answers from that `length` (falsify round on 82007b5, `tmp/lane/cfr-repro.journal`); a looped export reads `length` once, so a `length` that grows on each read still ends.
- Hosts: Node 22.18 or later (P11) and the browsers the `core` environment serves. The host requirement is `TextEncoder` and a `TextDecoder` that supports `fatal` for `utf-8` and `utf-16le` (`tmp/units/perf-evidence.md` § Node build support); no route needs a `windows-1252` decoder, `atob`, `btoa`, or `Buffer`.
- Inputs are untrusted: a malformed input ends in `undefined` or `false`, never a throw, a hang, or a superlinear cost.
- Out of bounds: a lenient door, an added face, an added measure, and the TC39 `Uint8Array` base64 and hex methods, which Node 22 lacks and whose semantics admit input codec refuses.

## Claims

The design round ran 2026-12-03 on `tmp/units/design-brief.md` (lanes `codec-subjective` and `codec-objective`, `planner` on Claude Opus 5.5). The lanes agree on every row; the reconciliation rules the questions either lane left open. Evidence is `tmp/units/perf-evidence.md`.

| Row | Capability | Ruling | Unit | Evidence |
| --- | ---------- | ------ | ---- | -------- |
| P1 | RFC 4648 §4: `encodeBase64`, `decodeBase64`, `measureBase64`, `isBase64` in counted walks over code tables | implement: encode writes ASCII codes into an owned `Uint8Array`, then `UTF8_DECODER.decode`; decode and measure walk a lookup keyed by code unit; `atob` excluded (it admits whitespace) | U1 | Floors 27.2× and 31.1× |
| P2 | RFC 4648 §5: `encodeBase64URL`, `decodeBase64URL`, `measureBase64URL`, `isBase64URL` walking the url alphabet directly rather than substituting through §4 | implement: the §4 walk over `BASE64_URL_ALPHABET` and `BASE64_URL_LOOKUP`, no padding; `length % 4 === 1` refuses; `+`, `/`, and `=` refuse by table absence | U1 | Census |
| P3 | RFC 4648 §8: `encodeHex`, `decodeHex`, `measureHex`, `isHex` | implement: ASCII codes then `UTF8_DECODER`; decode and measure over a code-keyed `HEX_LOOKUP` | U1 | Floors 25.3× and 4.4× |
| P4 | `encodeUTF8` onto the host `TextEncoder` after `isWellFormed` | implement | U2 | Floors 42.2× |
| P5 | ISO-8859-1: `encodeLatin1`, `decodeLatin1`, `isLatin1` | implement: encode by counted walk; decode widens each byte into an explicit little-endian pair, then `UTF16LE_DECODER` (host-endian independent, never a surrogate, so no `try`); chunked `String.fromCharCode(...chunk)` over an owned array is the fallback if U0 reads the widening route under the bar | U2 | Floors 9.2× and 21.4× |
| P6 | Windows-1252: `encodeWindows1252`, `decodeWindows1252`, `isWindows1252`, pure walk or host decoder | implement the pure walk; exclude the `windows-1252` host decoder (a `small-icu` build throws at module load). Decode takes P5's route over `WINDOWS_1252_HIGH`; encode reads a written-out inverse table `WINDOWS_1252_BYTES`, proven the exact inverse by a test | U2 | Floors 8.6× and 5.8×; Node build support |
| P7 | UTF-16LE: `encodeUTF16LE`, `decodeUTF16LE` onto the host fatal decoder or a walk, `isUTF16LE` | implement: encode by counted walk; decode through `UTF16LE_DECODER = new TextDecoder('utf-16le', { fatal: true, ignoreBOM: true })` in `decodeUTF8`'s exact shape (odd length refuses, length 0 answers `''`, shared and resizable views copied, `catch` answers `undefined`) | U2 | Floors 13.4× and 117.7×; Host decoder readings |
| P8 | Each guard asks its partial function or its measure, and what each allocates | retain: each guard asks its partial function, so the guide's "cannot drift apart" holds by construction and every guard inherits its function's gain | | Census (`is*` rows) |
| P9 | The guide's host statement ("Every function but `decodeUTF8` is pure ES") and § Where this package parts from WHATWG | implement: the host sentence names `TextEncoder` and the fatal `utf-8` and `utf-16le` decoders; § Where this package parts from WHATWG stays | U3 | Node build support |
| P10 | Proof: each 0.0.14 walk kept as a test oracle beside the rewritten export, with bench cases in `tests/src/core/helpers.bench.ts` | implement: one `{export}Oracle` per export holding its 0.0.14 walk; `encodeUTF8Oracle` and `decodeUTF16LEOracle` repoint from the platform objects to their 0.0.14 walks, because the platform bodies become the code under test; one bench case per rewritten export at 4 MB and one on short input | U1, U2 | the `decodeUTF8Oracle` precedent |
| P11 | Host floor: `engines.node` reads `>=22.18.0`, the floor of the runtime dependency `@orkestrel/contract` 0.0.28 and scaffold's `DEFAULT_ENGINES`, against the declared `>=22.12.0` | repair | U3 | installed manifests, 2026-12-03 |
| P12 | `decodeLatin1`, `decodeWindows1252`, and `isWindows1252` read the caller's own iterator: a replaced iterator hangs or throws, and a detached view throws `TypeError` | repair red then green: read indexed bytes, length 0 answers `''` | U2 | objective lane § M5; U0 records red |

### Design rulings

- Tables: reopened 2026-12-03 for 0.0.16 on msg's trigger, a consumer reading its own lenient walk faster than codec's strict one. The four Base64 walks read each code unit's value from `BASE64_VALUES` or `BASE64_URL_VALUES`, internal strings of 256 characters whose code at each index is the value (64 outside the alphabet), and refuse a group with an early `return undefined` when a unit exceeds 0xff or a value carries the 64 bit. A string holds the table because no caller can change one, where a typed array cannot be frozen and the record and array read 8.5× and 9.1× under U0's bars. Hex keeps its inline ranges. Until 0.0.15, each walk classified by ASCII ranges inline (candidate d in `tmp/probes/forms.ts`).
- Names: `BASE64_URL_ALPHABET`, `UTF8_ENCODER`, `UTF16LE_DECODER`, and `WINDOWS_1252_BYTES` in `src/core/constants.ts`, internal, and listed in `tests/guides.test.ts` `INTERNAL`. `BASE64_LOOKUP` and `HEX_LOOKUP` are removed from `constants.ts` and `INTERNAL`, and `BASE64_URL_LOOKUP` is not added. P2's "`BASE64_URL_LOOKUP`" and P1 and P3's "lookup keyed by code unit" read as this range classification.
- Reads: `?? 0` stays the typed-array read form; U0 read it at 21.5× and 26.1× against the non-null assertion's 23.0× and 23.4× (`tmp/lane/u0-reads.journal`).
- Decode route for P5 and P6: the widening into little-endian pairs through `UTF16LE_DECODER` stands, and the chunked `String.fromCharCode` fallback is not taken (§ State).
- Every walk takes the § Bindings counted form, writes a typed array its function creates once per index in order, reads typed arrays with `?? 0`, and refuses with an early `return undefined`.
- Inline duplication stays: a shared walk in `helpers.ts` would reach the barrel, and § Bounds refuses an added face.
- `String.fromCharCode` stays out of source unless U0 sends P5 to its fallback; `apply` is refused (`strictBindCallApply` needs an `as`), and spread runs only over an owned array.
- The platform-oracle cases whose assertions become unable to fail are retitled to the 0.0.14 walks they compare against, each ruled in its unit report.

### Units

| Unit | Rows | Role | Owns | After | Estimate (lane hours) |
| ---- | ---- | ---- | ---- | ----- | --------------------- |
| U0 | readings | `builder` | `tmp/baseline/5de538a` (a copy of the 5de538a `dist` made before any build), `tmp/probes/forms.ts`, its journals | none | 1.5 |
| U1 | P1, P2, P3, P10 part | `builder` | `constants.ts` RFC 4648 region; `helpers.ts` RFC 4648 region with the three measures and their comments; `tests/setup.ts` RFC oracles and `WIDE_TEXTS`; their `tests/setup.test.ts` cases; the RFC cases in `helpers.test.ts`; the RFC bench cases; the `INTERNAL` entries of the names it adds and removes | U0 | 3.5 |
| U2 | P4, P5, P6, P7, P10 part, P12 | `builder` | `constants.ts` `UTF8_ENCODER`, `UTF16LE_DECODER`, `WINDOWS_1252_BYTES`; `helpers.ts` `encodeUTF8` and the Latin-1, Windows-1252, and UTF-16LE regions (`decodeUTF8` untouched); `tests/setup.ts` charset oracles, repoints, and `UTF16LE_MUTANTS`; their `tests/setup.test.ts` cases; the charset and indexed-read cases in `helpers.test.ts` and `validators.test.ts`; the charset bench cases; the `INTERNAL` entries of the names it adds | U0 | 4 |
| U3 | P9, P11 | `opus`, subjective lane | `guides/codec.md`, `README.md`, the `helpers.bench.ts` header, `tests/guides.test.ts` apart from the `INTERNAL` entries U1 and U2 own, `package.json` `engines` | U1, U2 | 1 |
| U4 | bar | `builder` writes `tmp/probes/bar.ts` and the plans; `verifier` runs `interleave.ts` | `tmp/` only | U1, U2 | 2 |

U1 and U2 run in parallel worktrees based on the accepted main, each merging `--ff-only` to it first; each owns disjoint declarations in the shared files, and the Orchestrator merges the `helpers.ts` import block and the `INTERNAL` array that both edit. Each unit owns its names' `INTERNAL` entries so `test:guides` passes in its own worktree. Every unit runs format, lint, typecheck, and its project's tests on the touched scope, and probes each load-bearing line with `mutate.ts`. The falsify round reviews on Claude Opus 5.5.

## Performance bar

Ruling 2026-12-03, at the user's direction: comparison runs against 0.0.14 stop. The readings already taken stand: U0, U1, and U2's own, and the full reading on f96d15e over the ten Base64 and hex faces, where every row meets its bar. Every later reading measures the latest code against itself: U5 sets each crossover from the host-route and walk-route timings in the current build, and its post-routing probe shows each routed export within its spread of the faster route on both sides of the crossover. The following text records the bar the units met.

The bar reads each rewritten export at 4,000,000 bytes or code units in an interleaved comparison against `tmp/baseline/5de538a` with identical-side calibration (`orkestrel-harden` § Scripts, `interleave.ts`). Each factor is half the floor's in-run speedup, rounded down; halving covers the forms source takes that the floors did not run and the census's widest identical-side spread (47.7%).

| Export | Factor |
| ------ | ------ |
| `encodeBase64`, `encodeBase64URL` | 13× |
| `decodeBase64`, `decodeBase64URL`, `measureBase64URL`, `isBase64`, `isBase64URL` | 15× |
| `measureBase64` | 13× |
| `encodeHex` | 12× |
| `decodeHex`, `isHex` | 2× |
| `encodeUTF8` | 21× |
| `encodeLatin1`, `isLatin1` | 4× |
| `decodeLatin1` | 10× |
| `encodeWindows1252` | 2× |
| `decodeWindows1252`, `isWindows1252` | 4× |
| `encodeUTF16LE` | 6× |
| `decodeUTF16LE`, `isUTF16LE` | 58× |

`decodeUTF8`, `isUTF8`, `measureUTF8`, and `measureHex` stay no slower beyond the calibrated spread. Every rewritten export also stays no slower beyond the spread on short input: a 32-byte digest for `encodeHex`, 16- to 48-byte tokens for the Base64 faces, and short texts for the charsets (`methods.md` § Revert a speed-only change). A rewrite that misses its factor reverts to its 0.0.14 walk and keeps its oracle and bench.

## Release bar

A finding outside the claims blocks the release when it:

- changes any answer an export gives for any input, outside the two exceptions § Bounds rules;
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
| Guards that ask their measures instead of their partial functions | a consumer reading where guard allocation costs something real under its load |
| Firefox and WebKit readings of the `utf-16le` decoder and the chunk limit (only Chromium is installed here) | an engine installed, or a consumer reporting from one |
| A README Requirements line naming the host decoders | a host without `fatal` reported |
| Widening in chunks of at most 64 bytes in `decodeLatin1` and `decodeWindows1252`, where the host route reads about 250 ns at 32 bytes and about 1,100 ns at 36 (U5 report, open question 1) | a consumer reading on short Latin-1 or Windows-1252 input |
| A `UTF8_ENCODE_LIMIT` counted in output bytes rather than code units, since the walk's cost tracks output bytes (U5 report, open question 2) | a consumer reading on short text of three-byte characters |

## Open decisions

None recorded.

## State

- 5de538a adopts scaffold 0.0.154 and test 0.0.54; the release chain passes on that tree (`tmp/units/adopt-chain`).
- Census and floors read 2026-12-03 on the 5de538a build.
- The design round ran 2026-12-03 and is reconciled in § Claims.
- U0 read 2026-12-03 on Node 22.23.4 against `tmp/baseline/5de538a`, every arm agreeing with the baseline on its whole sample:
  - Tables at 4,000,000 (`tmp/lane/u0-tables-2.journal`): range classification reads 17.9× on `decodeBase64` (bar 15×), 17.9× on `measureBase64` (bar 13×), and 2.5× on `decodeHex` (bar 2×); the record reads 8.5×, 8.8×, and 1.2×, and the array 9.1×, 8.9×, and 1.1×.
  - Routes at 4,000,000 (`tmp/lane/u0-routes.journal`): widening reads 17.5× on `decodeLatin1` (bar 10×) and 11.0× on `decodeWindows1252` (bar 4×); the chunked spread reads 3.0× and 1.9×.
  - Short input (`tmp/lane/u0-short-rerun-2.journal`): range classification reads 0.09× to 0.12× of the baseline per call on 16- to 48-byte `decodeBase64` and `decodeBase64URL`; `encodeBase64` 0.11×, `decodeUTF16LE` 0.19×, and `encodeUTF8` 0.21× to 0.92× (spread 12.8% at 0.92×). The 64-character widening rows read 0.22× and 0.67× at spreads of 143.9% and 47.0%; U4 reads them again.
  - The published 0.0.14 tarball's `dist` equals the baseline copy byte for byte.
- Accepted: U1 (fbfea3c) and U2 (3ecd40a), merged on 3ecd40a with every gate exiting 0 (format, lint, typecheck, `test:src`, `test:setup`, `test:guides`, `test:policy`, `test:config`, and the bench file, 35 of 35). Receipts: `tmp/lane/u1-wt/` and `tmp/lane/u2-wt/`.
  - U1 compared every face with the baseline over 2,338,954 texts with no difference, and read 5.6× (`decodeHex`) to 39.4× (`encodeHex`) in one interleaved run at 4,000,000 units. `decodeBase64` (17.7×) and `decodeBase64URL` (18.8×) sit closest to their 15× bar; U4 reads them first.
  - U2 compared every charset face with its 0.0.14 walk over 70,958 texts and 80,156 buffers with no difference.
  - Bench and bar: a warmed vitest run reads `encodeLatin1` at 2.9× and `encodeWindows1252` at 1.5× to 1.7× against their walks, under their 4× and 2× factors. The interleaved fresh-process reading this bar names gives 4.42× and 5.19× against the 5de538a build (10 rounds, identical-side change 2.8%, `tmp/probes/faces-*.out.json`), so both rewrites stay. Their two bench cases assert faster than the walk, and U4 reads the factor.
  - Short input: `decodeWindows1252` reads 0.77× of its walk's speed on 8- to 64-byte buffers in a warmed run; U4 reads it against the no-slower rule.
  - Equivalent mutants kept: `remainder === 1` in `decodeBase64URL` and `measureBase64URL`, which the classification of the `NaN` past the end also refuses; and in `decodeUTF16LE` the odd-length refusal, which Node's fatal decoder also throws on, and the shared or resizable copy, which Chromium 153 requires because it refuses a resizable view.
  - Merge: U2's seeded bench bytes are renamed `buildCharsetBytes`, apart from U1's `buildBenchBytes`; the redundant zero high byte in the Latin-1 and Windows-1252 widening is removed.
  - False sentences for U3: `guides/codec.md` lines 11 to 12 (the pure-ES sentence), 64 and 129 (the lookups), 107 to 108 (`WINDOWS_1252_HIGH` read by `encodeWindows1252`), 487 to 493 (the platform oracles), and 502 to 516 (the sweep list).
- Accepted: U3 (7b83bde, from worktree commit b8d31f9 on 5f13821), with the shared sentences it reported corrected in 26c71a9. The guide names `TextEncoder` behind `encodeUTF8`, the fatal `utf-8` decoder behind `decodeUTF8` and the three RFC 4648 encoders, and the fatal `utf-16le` decoder behind `decodeUTF16LE`, `decodeLatin1`, and `decodeWindows1252`; every false sentence § State listed is rewritten against a cited source line; `engines.node` reads `>=22.18.0` in `package.json`, the lockfile root, and the README; and `git diff 5f13821 -- src tests` changes comments and one test title alone. Gates on 26c71a9: `format:check`, `lint:check`, `check`, `test:src`, `test:setup`, `test:guides`, `test:policy`, and `test:config` exit 0 (`tmp/lane/orch-*.log`; receipts `tmp/lane/u3-wt/`).
- U4 instrument, first pass (worktree on 892f6d7, `tmp/probes/bar/` there): `face.ts`, `plans.ts`, and `run.ts` meet criteria 1 and 3; criterion 2 misses on one row, where `decodeWindows1252` short reads 0.718 against itself at a spread of 0.169 (`smoke-aa/report.md`).
  - Ruling on fill: each factor verdict reads the golden-ratio fill of `buildBenchBytes`, the fill the floors behind § Performance bar ran on, and every Base64 and hex face also reports a seeded random fill held to the no-slower rule. On random bytes `decodeBase64` reads 8.74× against 17.28× on the golden-ratio fill (`cand-8`, `cand-8-sequence`); the release notes carry both.
  - Ruling on short rows: one identical-side plan does not bound a call of about 1 µs. A short row's spread is the widest identical-side change and deviation over repeated identical-side plans, repeated until another plan does not widen it, and the compared row reports its median factor over the same count of compared plans.
  - `decodeWindows1252` short reads 0.49 to 0.77 of its walk in four readings (U0, U2, `cand-8`, `cand-8-sequence`), past the widest identical-side change read so far. When the verifier's reading confirms the miss, a unit routes short input to the 0.0.14 walk at the measured crossover, per `methods.md` § Revert a speed-only change that misses its own acceptance.
  - Process: the builder ran `python3 -V` once, ran wait loops outside the lane, and left three polling loops and a queued lane run alive; the Orchestrator stopped them.
- Accepted: the U4 instrument, `tmp/probes/bar/` (`face.ts`, `plans.ts`, `run.ts`), amended to both rulings. Its identical-side smoke over `decodeBase64`, `encodeLatin1`, and `decodeWindows1252` reads all eight rows within their spreads, the short rows over 2 to 4 repeated plans (`tmp/probes/bar/smoke-aa/report.md`). The candidate run on 892f6d7 reads `decodeBase64` long 16.38× on the golden-ratio fill (bar 15×) and 9.03× on random bytes, `encodeLatin1` long 5.26× (bar 4×), and `decodeWindows1252` long 11.87× (bar 4×); `decodeWindows1252` short reads 0.4937 at a spread of 0.146 and misses the no-slower rule (`tmp/probes/bar/cand-8/report.md`).
  - Ruling: the full reading runs before any fix, because each face that calls `UTF8_DECODER`, `UTF8_ENCODER`, or `UTF16LE_DECODER` carries a host call on short input; one unit then repairs every short-input miss the reading finds.
  - Process: the builder left one queued lane ticket at its report; the Orchestrator stopped it.
- The full reading ran on f96d15e for `encodeBase64`, `decodeBase64`, `measureBase64`, `isBase64`, `encodeBase64URL`, `decodeBase64URL`, `measureBase64URL`, `isBase64URL`, `encodeHex`, and `decodeHex`; no row misses (`tmp/probes/bar/full/`). The Orchestrator stopped it there.
  - Ruling on order, amending the ruling that the full reading runs before any fix: U5 measures the crossover of each rewritten export behind a host call (`encodeUTF8`, `decodeLatin1`, `decodeWindows1252`, `decodeUTF16LE`) with a short-length probe, routes input below it to a walk inline whose answers equal the 0.0.14 walk's (U5 wrote a counted walk for `encodeUTF8`; the re-audit's claim 1 ruling), and then reads the other 15 faces once on its own tree, from `tmp/units/u5-brief.md`. The reading before the fix would repeat on those faces after it.
  - Ruling on review: the falsify round runs now on 82007b5 beside U5, from `tmp/units/falsify-brief.md` (one `reviewer` lane on Claude Opus 5.5, objective, over the clean clone `tmp/cfr`). U5's diff takes a `checker` pass on its acceptance criteria and boundary cases.
- Accepted: U5 (e68ef91, from worktree commit 7e072ff on 82007b5; report `tmp/units/u5-report.md`, journals `tmp/lane/cu5-wt/lane/`). `encodeUTF8` encodes a well-formed text of up to 43 code units (`UTF8_ENCODE_LIMIT`) through an inline counted walk and a longer one through `UTF8_ENCODER`; `decodeLatin1`, `decodeWindows1252`, and `decodeUTF16LE` read faster on the host call at every length from 2 to 128 and keep it. The routed export reads within spread of the faster route at all 11 lengths read. The falsify repairs: `encodeHex`, `decodeLatin1`, and `decodeWindows1252` read `length` once; the ASCII-neighbour population kills the `0x5b` mutant; the three oracles hold their 0.0.14 walks. 9 `mutate.js` probes: 6 fail a test, and the 3 route mutants are equivalent because both routes answer the same bytes.
  - The Orchestrator corrected the `UTF8_ENCODER` TSDoc and the guide's host-object sentence before the merge.
  - Gates on e68ef91, in the clean clone `tmp/cfr`: `format:check`, `lint:check`, `check`, `build`, and `npm test` exit 0 in 30.5 s (`tmp/lane/cg5.journal`).
  - Ruling on review, amending the `checker` ruling: one `reviewer` re-audit of the repaired claims and the route, in a fresh context, from `tmp/units/reaudit-brief.md`, runs beside the release preparation.
  - Process: the Orchestrator removed U5's worktree before moving its `tmp/probes/u5/` folder, which deleted the probe scripts and the mutated-run logs; the journals keep every reading and every `mutate.js` JSON line.
- The release commit 5666079 bumps 0.0.14 to 0.0.15: `compare.js` reads 4 files changed against the published 0.0.14, the 10 `pins.js` hits are ruled inert, and every Orkestrel pin matches the registry. The release chain passes in a fresh clone of 5666079 in 39.1 s (`tmp/units/steps-0015/`), and msg's `check` and `test:src` (561) pass on the packed 0.0.15 in a fresh clone of msg (`tmp/lane/ccs.journal`).
- Re-audit of U5 on e68ef91 (`tmp/units/reaudit-brief.md`, one `reviewer` lane on Claude Opus 5.5): `VERDICT: FAIL 1, 2, 4; outside the claims: none`.
  - Claim 1: every answer holds; the walk below the limit is a counted rewrite whose answers equal the 0.0.14 walk's, not the 0.0.14 walk's own form. Ruling: the counted walk stands, because `.claude/rules/typescript.md` § Bindings fixes the loop form, the crossover was read on that walk, and the boundary case compares it with `encodeUTF8Oracle`, which holds the 0.0.14 walk. The record names it a counted walk.
  - Claim 2: `encodeBase64` and `encodeBase64URL` read `length` three times; both ended. Repaired in 8621bba.
  - Claim 4: the ASCII population dropped every unit any alphabet holds, so the hex mutant admitting `g` as a pair's second digit survived. Repaired in 8621bba; the mutant fails the hex oracle sweep.
  - F1, the 11-face reading `u5-brief.md` step 4 names: dropped by message at the user's direction of 2026-12-03 (§ Performance bar, self-only ruling); the routed export's own reading stands in its place. F2: the `UTF8_ENCODE_LIMIT` TSDoc names only the lengths its journals read, repaired in 8621bba.
  - 8621bba, written by the Orchestrator: each of 3 `mutate.js` probes (the hex `g` mutant and a second `length` read in each encoder) fails one test, and each restored run passes (`tmp/probes/f6/`, `tmp/lane/cf6-*.journal`).
- The closure check on 8621bba (`tmp/units/closure-brief.md`, one `checker` lane on Claude Haiku 5.5) read finding 3 open on the plan's own wording; the recheck after the wording repair reads `VERDICT: PASS`. The release chain passes in a fresh clone of 8621bba (`tmp/units/steps-0015b/`), and msg's `check` and `test:src` (561) pass on the packed 0.0.15 (`tmp/lane/ccs2.journal`).
- Released: `@orkestrel/codec@0.0.15` on 2026-12-03 from `tmp/rel15` (8621bba), on the user's one-time code. `window.js` reads the upload accepted and the registry tarball served; the registry's `dist.shasum` reads `932598fd8b9c26af89139d75826e9ab3f170f022`, the shasum of `tmp/packs/orkestrel-codec-0.0.15.tgz` (`tmp/units/publish--orkestrel-codec.log`).
- msg adopted `^0.0.15` with html 0.0.21 (msg plan, U9-0).
- Round 0.0.16, opened 2026-12-03 from msg's fix round: msg's one-pass lenient Base64 walk through a string table read faster than codec's strict range walk, and the user ruled that codec takes the faster form.
  - The four walks read the § Design rulings tables. No face, door, or export changes; `BASE64_VALUES` and `BASE64_URL_VALUES` join `INTERNAL` in `tests/guides.test.ts`.
  - Proof: the existing oracle sweeps hold the rewrite, and 11 `mutate.js` probes each fail a test and their restored runs pass (`tmp/probes/c16/mutants.ts`, `tmp/lane/c16-mutants.journal`): each walk's code-unit check in its groups and its last group, `decodeBase64`'s alphabet check in both, and the url table read from the §4 alphabet. `format:check`, `lint:check`, `check`, `build`, and `npm test` exit 0, `test:src` 237 (`tmp/lane/c16-*.journal`).
  - Reading against 0.0.15, self-only, 3 runs of 15 alternating rounds with a second 0.0.15 instance as the identical side (`tmp/probes/c16/bar.ts`, `tmp/lane/c16-bar*.journal`, Node 22.23.4): at 4,000,000 characters the per-face median over the three runs reads 2.90 (`measureBase64URL`) to 3.43 (`decodeBase64URL`) times faster, and single runs read 2.40 to 3.54 (`decodeBase64` 35.79 ms against 11.31 ms in run 1, identical-side spread 0.4%); the host `atob` with a counted copy reads 7.76 to 7.89 ms. On 16-, 32-, and 48-byte tokens the median speedup over the three runs reads 1.00 (`isBase64URL`) to 1.08 (`isBase64`); single runs read 0.95 to 1.13, flipping sign between runs, so the short-input bar holds.
- Falsify round over fce4f0e and html 650df9c (`tmp/units/falsify16-brief.md`, one `reviewer` lane on Claude Opus 5.5): `VERDICT: FAIL 5, 7; outside the claims: none`.
  - Claim 5: the 4,000,000-character range quoted run 3 alone; repaired in the preceding bullet. Claim 7 is html's (html plan, round 0.0.22).
  - F1: no population reached a unit from U+0080 to U+00FF, so a table cut to 128 entries and a 7-bit mask survived by reading. `WIDE_TEXTS` carries each such unit at every `WIDE_FRAMES` position. F2: the sweep comment named only a range read; it names the table. F3: the 11 probes held `decodeBase64`'s alphabet check alone; the preceding bullet states their reach.
  - Repair proof: 9 further `mutate.js` probes each fail a test and their restored runs pass (`tmp/lane/c16-mutants2.journal`): each table cut to 128 entries, a 7-bit mask in `decodeBase64`'s groups, and the alphabet check in the groups and the last group of `decodeBase64URL`, `measureBase64`, and `measureBase64URL`. `format:check`, `lint:check`, `check`, `build`, and `npm test` exit 0 on the repair, `test:src` 237 (`tmp/lane/c16-repair-gates.journal`).
- The release commit 0810ee4 bumps 0.0.15 to 0.0.16: `compare.js` reads 2 files changed against the published 0.0.15, and `pins.js` reads 0 hits (`tmp/lane/c16-compare.journal`). The closure check on the repair (`tmp/units/closure16-brief.md`, one `checker` lane on Claude Haiku 5.5) reads `VERDICT: PASS`. The release chain passes in a fresh clone of 0810ee4, 8 of 8 steps (`tmp/units/steps-0016/`), and the pack from that clone reads shasum `397c81072d2dbc5a65000c3fcf536da8793dbb65` (`tmp/packs/rel16/`). msg's `check`, `build`, and `test:guides` pass on the packed 0.0.16 and html 0.0.22, and `test:src` passes 652 of 653; the one failure is msg's CRLF render expectation, which html 0.0.22 changes (`tmp/lane/mc16-final.journal` in msg).
- Released: `@orkestrel/codec@0.0.16` on 2026-12-03 from `tmp/rel16` (0810ee4), with html 0.0.22 in one batch, on the user's one-time code. `window.js` reads the upload accepted and the registry tarball served; the registry's `dist.shasum` reads `397c81072d2dbc5a65000c3fcf536da8793dbb65`, the shasum of `tmp/packs/rel16/orkestrel-codec-0.0.16.tgz` (`tmp/units/publish--orkestrel-codec.log`).
- Next action: msg pins `^0.0.16` with html `^0.0.22`.

## Sequence

1. Design round: one subjective and one objective lane on one brief, blind to each other; reconcile into rulings, units, owned files, and bars.
2. Implement the units, each export against its 0.0.14 oracle, then measure.
3. Falsify round, release chain in a fresh clone, release on the user's one-time code, then msg adopts.
