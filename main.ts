import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';

// Bulk IBAN validator: one pass over the input bytes. Spaces are
// skipped and a-z upper-cased as they come; the rearranged number
// (chars 5..end, then the first four) is reduced mod 97 whenever
// it grows past 10^7, so no BigInt and no per-line allocation.
// Lines already known invalid are skipped with a native memchr
// (Buffer.indexOf) to the next newline. Output is written as
// bytes into a preallocated, growable buffer. Non-ASCII bytes need
// no decoding: they fail the A-Z / digit ranges exactly as the
// decoded letter outside A-Z would.

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).filter((f) => f.endsWith('.in')).sort()[0];
const buf = readFileSync(inDir + '/' + name);
const len = buf.length;

let cap = len > 65536 ? len : 65536;
let out = new Uint8Array(cap);
let op = 0;

let i = 0;
while (i < len) {
  if (op + 11 > cap) {
    const bigger = new Uint8Array(cap * 2);
    bigger.set(out);
    out = bigger;
    cap *= 2;
  }
  // First two non-space characters decide the CC prefix.
  let c0 = 0;
  let c1 = 0;
  let pos = 0; // non-space characters seen on this line
  let rem = 0;
  let bad = false;
  while (i < len) {
    let b = buf[i++];
    if (b === 10) break; // LF: end of line
    if (b === 32) continue; // space: stripped
    if (b >= 97 && b <= 122) b -= 32; // a-z -> A-Z
    pos++;
    if (pos === 1) {
      c0 = b;
      if (b < 65 || b > 90) { bad = true; break; }
    } else if (pos === 2) {
      c1 = b;
      if (b < 65 || b > 90) { bad = true; break; }
    } else if (pos <= 4) {
      // Check digits: must be digits; held for the end of the number.
      if (b < 48 || b > 57) { bad = true; break; }
      if (pos === 3) c0 = b * 65536 + c0; // pack first check digit above CC letter
      else c1 = b * 65536 + c1;
    } else {
      if (pos > 34) { bad = true; break; }
      if (b >= 48 && b <= 57) {
        rem = rem * 10 + (b - 48);
      } else if (b >= 65 && b <= 90) {
        rem = rem * 100 + (b - 55); // A=10 .. Z=35
      } else {
        bad = true;
        break;
      }
      if (rem >= 10000000) rem %= 97;
    }
  }
  if (bad) {
    // Skip the rest of the line natively.
    if (i <= len && (i === 0 || buf[i - 1] !== 10)) {
      const nl = buf.indexOf(10, i);
      i = nl === -1 ? len : nl + 1;
    }
    if (pos >= 2 && (c0 & 0xffff) >= 65 && (c0 & 0xffff) <= 90 &&
        (c1 & 0xffff) >= 65 && (c1 & 0xffff) <= 90) {
      out[op++] = c0 & 0xffff;
      out[op++] = c1 & 0xffff;
    } else {
      out[op++] = 88; // X
      out[op++] = 88;
    }
    out[op++] = 32;
    out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
    out[op++] = 76; out[op++] = 73; out[op++] = 68; out[op++] = 10;
    continue;
  }
  // Append the first four characters (CC + check digits) to the number.
  const cc0 = pos >= 2 ? c0 & 0xffff : 88;
  const cc1 = pos >= 2 ? c1 & 0xffff : 88;
  let valid = false;
  if (pos >= 15) {
    rem = rem * 100 + (cc0 - 55);
    if (rem >= 10000000) rem %= 97;
    rem = rem * 100 + (cc1 - 55);
    if (rem >= 10000000) rem %= 97;
    rem = rem * 10 + ((c0 >> 16) - 48);
    rem = rem * 10 + ((c1 >> 16) - 48);
    valid = rem % 97 === 1;
  }
  out[op++] = cc0;
  out[op++] = cc1;
  out[op++] = 32;
  if (valid) {
    out[op++] = 86; out[op++] = 65; out[op++] = 76; out[op++] = 73;
    out[op++] = 68; out[op++] = 10;
  } else {
    out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
    out[op++] = 76; out[op++] = 73; out[op++] = 68; out[op++] = 10;
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, op));
// Revision note: byte-level single pass with running mod-97 avoids per-line string allocation.
// Second revision: memchr skip for invalid lines keeps bulk throughput high.
