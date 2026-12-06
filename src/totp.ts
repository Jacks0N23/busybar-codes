/**
 * Time-based one-time passwords (RFC 6238) with HMAC-SHA1 (RFC 2104, FIPS 180-4), in plain JavaScript.
 *
 * The BUSY Bar's runtime has no `crypto.subtle`, no `TextEncoder` and no BigInt, so everything here works on arrays
 * of bytes (numbers 0–255) and 32-bit words. Every function is pure: same input, same output, nothing else touched.
 */

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/**
 * A secret as people paste it, made canonical: spaces and dashes dropped, letters in upper case, `=` padding cut.
 * "jbsw y3dp-ehpk 3pxp==" becomes "JBSWY3DPEHPK3PXP".
 */
export function normalizeSecret(text: string): string {
  return text.replace(/[\s-]/g, "").toUpperCase().replace(/=+$/, "");
}

/**
 * Decodes base32 (RFC 4648, the alphabet A–Z and 2–7) into bytes. Takes the text as `normalizeSecret` leaves it.
 * Throws on a letter outside the alphabet or on an empty text: such a secret cannot make a code.
 */
export function base32Decode(text: string): number[] {
  if (text.length === 0) throw new Error("empty secret");
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < text.length; i++) {
    const value = BASE32.indexOf(text[i]);
    if (value < 0) throw new Error(`not base32: "${text[i]}"`);
    // At most 12 bits are ever kept, so the buffer stays a small integer.
    buffer = ((buffer << 5) | value) & 0xfff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 0xff);
    }
  }
  // Leftover bits are padding; a secret shorter than one byte has none to give.
  if (bytes.length === 0) throw new Error("secret too short");
  return bytes;
}

/** 32-bit left rotation. */
function rotl(x: number, n: number): number {
  return (x << n) | (x >>> (32 - n));
}

/** SHA-1 of a byte array, as 20 bytes. */
export function sha1(message: readonly number[]): number[] {
  // Padding: a 1 bit, zeros to 56 mod 64 bytes, then the length in bits as a 64-bit big-endian number.
  const length = message.length;
  const padded = message.slice();
  padded.push(0x80);
  while (padded.length % 64 !== 56) padded.push(0);
  const bitsHigh = Math.floor(length / 0x20000000); // length * 8 / 2^32, without leaving 53-bit precision
  const bitsLow = (length * 8) >>> 0;
  padded.push((bitsHigh >>> 24) & 0xff, (bitsHigh >>> 16) & 0xff, (bitsHigh >>> 8) & 0xff, bitsHigh & 0xff);
  padded.push((bitsLow >>> 24) & 0xff, (bitsLow >>> 16) & 0xff, (bitsLow >>> 8) & 0xff, bitsLow & 0xff);

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Array<number>(80);

  for (let block = 0; block < padded.length; block += 64) {
    for (let i = 0; i < 16; i++) {
      const j = block + i * 4;
      w[i] = (padded[j] << 24) | (padded[j + 1] << 16) | (padded[j + 2] << 8) | padded[j + 3];
    }
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const t = (rotl(a, 5) + f + e + k + w[i]) | 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = t;
    }
    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }

  const digest: number[] = [];
  for (const h of [h0, h1, h2, h3, h4]) digest.push((h >>> 24) & 0xff, (h >>> 16) & 0xff, (h >>> 8) & 0xff, h & 0xff);
  return digest;
}

/** HMAC-SHA1 of `message` with `key`, as 20 bytes (RFC 2104, block size 64). */
export function hmacSha1(key: readonly number[], message: readonly number[]): number[] {
  const block = key.length > 64 ? sha1(key) : key.slice();
  while (block.length < 64) block.push(0);
  const inner: number[] = [];
  const outer: number[] = [];
  for (let i = 0; i < 64; i++) {
    inner.push(block[i] ^ 0x36);
    outer.push(block[i] ^ 0x5c);
  }
  return sha1(outer.concat(sha1(inner.concat(message as number[]))));
}

/** HOTP (RFC 4226): the code for one value of the counter, `digits` long with leading zeros. */
export function hotp(secret: readonly number[], counter: number, digits: number): string {
  // The counter as 8 bytes, big-endian. It is far below 2^53, so the high half is a plain division.
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  const message = [
    (high >>> 24) & 0xff, (high >>> 16) & 0xff, (high >>> 8) & 0xff, high & 0xff,
    (low >>> 24) & 0xff, (low >>> 16) & 0xff, (low >>> 8) & 0xff, low & 0xff,
  ];
  const mac = hmacSha1(secret, message);
  // Dynamic truncation: the low 4 bits of the last byte pick where 31 bits are read.
  const offset = mac[19] & 0x0f;
  const binary =
    ((mac[offset] & 0x7f) * 0x1000000) + (mac[offset + 1] << 16) + (mac[offset + 2] << 8) + mac[offset + 3];
  const code = String(binary % Math.pow(10, digits));
  return "0".repeat(Math.max(0, digits - code.length)) + code;
}

/** TOTP (RFC 6238): the code at `unixSeconds` for a period of `period` seconds. */
export function totp(secret: readonly number[], unixSeconds: number, period: number, digits: number): string {
  return hotp(secret, Math.floor(unixSeconds / period), digits);
}

/** Seconds until the code shown at `unixSeconds` changes: `period` right after a change, 1 just before the next. */
export function secondsLeft(unixSeconds: number, period: number): number {
  return period - (Math.floor(unixSeconds) % period);
}
