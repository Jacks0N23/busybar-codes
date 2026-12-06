/**
 * Checks src/totp.ts against the published test vectors and against Node's own crypto.
 * Run with `npm test`: Node 24 and newer run TypeScript as it is, with no build step.
 */
import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { test } from "node:test";

import { base32Decode, hmacSha1, hotp, normalizeSecret, secondsLeft, sha1, totp } from "../src/totp.ts";

const ascii = (text: string): number[] => Array.from(text, (c) => c.charCodeAt(0));
const hex = (bytes: readonly number[]): string => bytes.map((b) => b.toString(16).padStart(2, "0")).join("");

test("RFC 6238, appendix B: SHA1, 8 digits, 30 s", () => {
  const key = ascii("12345678901234567890");
  const vectors: [number, string][] = [
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"],
  ];
  for (const [time, code] of vectors) assert.equal(totp(key, time, 30, 8), code, `T = ${time}`);
});

test("RFC 4226, appendix D: HOTP, 6 digits", () => {
  const key = ascii("12345678901234567890");
  const codes = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
  codes.forEach((code, counter) => assert.equal(hotp(key, counter, 6), code, `counter ${counter}`));
});

test("RFC 4648, section 10: base32", () => {
  const vectors: [string, string][] = [
    ["MY", "f"],
    ["MZXQ", "fo"],
    ["MZXW6", "foo"],
    ["MZXW6YQ", "foob"],
    ["MZXW6YTB", "fooba"],
    ["MZXW6YTBOI", "foobar"],
  ];
  for (const [encoded, plain] of vectors) assert.deepEqual(base32Decode(encoded), ascii(plain), encoded);
});

test("secrets as people paste them", () => {
  assert.equal(normalizeSecret("jbsw y3dp-ehpk 3pxp=="), "JBSWY3DPEHPK3PXP");
  assert.equal(normalizeSecret("  JBSW\tY3DP\n"), "JBSWY3DP");
  // The demo key decodes to "Hello!" and 0xDEADBEEF.
  assert.equal(hex(base32Decode("JBSWY3DPEHPK3PXP")), "48656c6c6f21deadbeef");
});

test("secrets that cannot make a code are refused, not guessed", () => {
  for (const bad of ["", "A", "JBSW1DPE", "JBSWY3DP!", "ÄBCD"]) {
    assert.throws(() => base32Decode(normalizeSecret(bad)), undefined, JSON.stringify(bad));
  }
});

test("SHA-1 and HMAC-SHA1 match Node's crypto for every length around the block edges", () => {
  for (let length = 0; length <= 200; length++) {
    const message = [...randomBytes(length)];
    assert.equal(hex(sha1(message)), createHash("sha1").update(Buffer.from(message)).digest("hex"), `sha1, ${length} bytes`);
    // Keys shorter than, equal to and longer than the 64-byte block.
    const key = [...randomBytes(length % 90)];
    assert.equal(
      hex(hmacSha1(key, message)),
      createHmac("sha1", Buffer.from(key)).update(Buffer.from(message)).digest("hex"),
      `hmac, key ${key.length} bytes, message ${length} bytes`,
    );
  }
});

/** A second TOTP, written with Node's crypto and BigInt, for the demo key and random times. */
function reference(secret: Buffer, unixSeconds: number, period: number, digits: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(unixSeconds / period)));
  const mac = createHmac("sha1", secret).update(counter).digest();
  const offset = mac[19] & 0x0f;
  const binary = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** digits).padStart(digits, "0");
}

test("the demo key gives the codes any authenticator app gives", () => {
  const secret = base32Decode("JBSWY3DPEHPK3PXP");
  for (let i = 0; i < 500; i++) {
    const time = Math.floor(Math.random() * 4_000_000_000);
    for (const period of [30, 60]) {
      for (const digits of [6, 8]) {
        assert.equal(totp(secret, time, period, digits), reference(Buffer.from(secret), time, period, digits), `T = ${time}`);
      }
    }
  }
});

test("seconds left in the period", () => {
  assert.equal(secondsLeft(0, 30), 30);
  assert.equal(secondsLeft(29, 30), 1);
  assert.equal(secondsLeft(30.9, 30), 30);
  assert.equal(secondsLeft(119, 60), 1);
});
