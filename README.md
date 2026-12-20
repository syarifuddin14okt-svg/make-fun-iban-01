[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) [![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/syarifuddin14okt-svg/make-fun-iban-01/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard) [![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/syarifuddin14okt-svg/make-fun-iban-01/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

# Fastest Bulk IBAN Checksum Validator in Node

`main.ts` (Node 22, standard library only; plain JavaScript, no type
annotations to strip) reads `$MAKEFUN_INPUT_DIR/<id>.in`
(default `/input/<id>.in`) and writes one `<CC> VALID` / `<CC> INVALID`
(or `XX INVALID`) line per input line to `$MAKEFUN_OUTPUT_DIR/<id>.out`
(default `/output/<id>.out`). No country or country-length list is
checked, per the kit rules: length 15-34, pattern
`/^[A-Z]{2}\d{2}[A-Z0-9]+$/` after stripping spaces and upper-casing,
and the rearranged number congruent to 1 mod 97.

## Approach

- One pass over the input `Buffer` bytes: spaces skipped and `a-z`
  upper-cased as they come, no per-line strings or regex.
- The first four characters are held back and appended to the running
  number at end of line; letters contribute two digits (`A=10`..`Z=35`)
  via `rem * 100 + (b - 55)`, digits via `rem * 10 + (b - 48)`, reduced
  mod 97 whenever the remainder passes 10^7 — no BigInt.
- A line already known invalid (bad leading letters, letter in the
  check digits, punctuation, length over 34) is skipped to the next
  newline with the native `Buffer.indexOf` memchr.
- Output bytes are written into a preallocated growable `Uint8Array`
  and flushed with a single `writeFileSync`.

## Local results

All three kit examples match the reference byte for byte, including the
~95,000-line practice file. Known cases check out
(`GB29 NWBK 6016 1331 9268 19` and `DE89370400440532013000` valid,
single-digit mutations invalid, empty/spaces/one-letter lines
`XX INVALID`). Benchmark: 1,047,079 lines (11x the practice file,
29.7 MB) in ~0.60 s best / ~0.70 s median wall including Node start,
output exactly the repeated reference.
