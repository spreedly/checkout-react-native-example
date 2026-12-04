/* eslint-disable no-bitwise -- byte-level UTF-8 / Base64 / SHA-256 encoding needs bitwise operators */
import { usesHostedSampleBackend } from './config';
import { utf8Bytes } from './utf8';

/**
 * Hosted sample backend retains a card only for the app that created it: cards carry
 * `sample_app_owner` = SHA-256 hex of a per-launch secret, and retain sends the secret as
 * `owner_secret`. The secret stays in memory only and is never logged.
 */
export const SAMPLE_APP_OWNER_METADATA_KEY = 'sample_app_owner';

let ownerSecret: string | null = null;

export function getSampleAppOwnerSecret(): string {
  if (ownerSecret === null) {
    ownerSecret = generateUuidV4();
  }
  return ownerSecret;
}

/** Empty on a custom backend. */
export function sampleAppOwnerMetadata(): Record<string, string> {
  if (!usesHostedSampleBackend()) return {};
  return {
    [SAMPLE_APP_OWNER_METADATA_KEY]: sha256Hex(getSampleAppOwnerSecret()),
  };
}

/** The owner key wins over a caller's value. */
export function withSampleAppOwner<T extends Record<string, string>>(
  metadata: T
): T & Record<string, string> {
  return { ...metadata, ...sampleAppOwnerMetadata() };
}

/** Bottom sheet `metadata` option. Needs native Android SDK 1.6.0+ / iOS 1.8.0+. */
export function bottomSheetOwnerMetadataOption(): {
  metadata?: Record<string, string>;
} {
  const metadata = sampleAppOwnerMetadata();
  return Object.keys(metadata).length > 0 ? { metadata } : {};
}

export function resetSampleAppOwnerSecretForTests(): void {
  ownerSecret = null;
}

type RandomSource = { getRandomValues?: (array: Uint8Array) => Uint8Array };

/**
 * UUID v4. Hermes (RN 0.79) has no `crypto`, so this falls back to `Math.random`, which is not
 * secure: fine for sample-backend test cards only, never for anything security-sensitive.
 */
export function generateUuidV4(
  random: RandomSource | undefined = (globalThis as { crypto?: RandomSource })
    .crypto
): string {
  const bytes = new Uint8Array(16);
  if (random && typeof random.getRandomValues === 'function') {
    random.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8]! & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(
    ''
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

/** Lower-case hex SHA-256 of UTF-8 `input` (pure JS: Hermes has no WebCrypto). */
export function sha256Hex(input: string): string {
  const message = utf8Bytes(input);
  const bitLength = message.length * 8;
  message.push(0x80);
  while (message.length % 64 !== 56) message.push(0);
  const high = Math.floor(bitLength / 0x100000000);
  const low = bitLength >>> 0;
  message.push(
    (high >>> 24) & 0xff,
    (high >>> 16) & 0xff,
    (high >>> 8) & 0xff,
    high & 0xff,
    (low >>> 24) & 0xff,
    (low >>> 16) & 0xff,
    (low >>> 8) & 0xff,
    low & 0xff
  );

  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  const w = new Array<number>(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < message.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      w[i] =
        ((message[j]! << 24) |
          (message[j + 1]! << 16) |
          (message[j + 2]! << 8) |
          message[j + 3]!) >>>
        0;
    }
    for (let i = 16; i < 64; i++) {
      const w15 = w[i - 15]!;
      const w2 = w[i - 2]!;
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K[i]! + w[i]!) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0]! + a) >>> 0;
    h[1] = (h[1]! + b) >>> 0;
    h[2] = (h[2]! + c) >>> 0;
    h[3] = (h[3]! + d) >>> 0;
    h[4] = (h[4]! + e) >>> 0;
    h[5] = (h[5]! + f) >>> 0;
    h[6] = (h[6]! + g) >>> 0;
    h[7] = (h[7]! + hh) >>> 0;
  }
  return h.map((x) => x.toString(16).padStart(8, '0')).join('');
}
