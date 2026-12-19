/**
 * @file shareLink.ts
 * @brief Zero-dependency LZ-style URL-safe compression for shareable circuit links.
 *
 * Compresses netlist text using a compact LZW dictionary encoder over UTF-8 bytes
 * serialized as base64url inside `#circuit=...`. Works synchronously in both
 * browsers and Node (Vitest).
 */

const HASH_PREFIX = 'circuit=';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Compresses arbitrary UTF-8 text into a compact URL-safe token.
 * Uses 12-bit LZW codes packed into bytes (3 bytes per 2 codes) with a `1:` version tag.
 */
export function compressNetlist(text: string): string {
  const encoder = new TextEncoder();
  const input = encoder.encode(text);
  if (input.length === 0) {
    return '1:';
  }

  const dict = new Map<string, number>();
  for (let i = 0; i < 256; i += 1) {
    dict.set(String.fromCharCode(i), i);
  }

  let nextCode = 256;
  const MAX_CODE = 4095;
  const codes: number[] = [];

  let phrase = String.fromCharCode(input[0] ?? 0);
  for (let i = 1; i < input.length; i += 1) {
    const ch = String.fromCharCode(input[i] ?? 0);
    const combined = phrase + ch;
    if (dict.has(combined)) {
      phrase = combined;
    } else {
      codes.push(dict.get(phrase) ?? 0);
      if (nextCode <= MAX_CODE) {
        dict.set(combined, nextCode);
        nextCode += 1;
      }
      phrase = ch;
    }
  }
  codes.push(dict.get(phrase) ?? 0);

  // Pack 12-bit codes into a byte stream
  const packed: number[] = [];
  for (let i = 0; i < codes.length; i += 2) {
    const c1 = codes[i] ?? 0;
    const c2 = i + 1 < codes.length ? (codes[i + 1] ?? 0) : -1;
    packed.push((c1 >> 4) & 0xff);
    if (c2 >= 0) {
      packed.push(((c1 & 0x0f) << 4) | ((c2 >> 8) & 0x0f));
      packed.push(c2 & 0xff);
    } else {
      packed.push((c1 & 0x0f) << 4);
    }
  }

  // First byte flag: 1 if odd code count (last nibble ignored), 0 if even
  const header = new Uint8Array(packed.length + 1);
  header[0] = codes.length % 2;
  header.set(packed, 1);

  return `1:${bytesToBase64Url(header)}`;
}

/** Decompresses a token produced by `compressNetlist()`. Returns null on invalid input. */
export function decompressNetlist(token: string): string | null {
  try {
    if (!token.startsWith('1:')) {
      return null;
    }
    const payload = token.slice(2);
    if (payload.length === 0) {
      return '';
    }
    const header = base64UrlToBytes(payload);
    if (header.length < 1) {
      return null;
    }
    const hasOddTrailing = header[0] === 1;
    const codes: number[] = [];

    for (let i = 1; i < header.length; i += 3) {
      const b0 = header[i];
      const b1 = header[i + 1];
      if (b0 === undefined || b1 === undefined) {
        break;
      }
      codes.push((b0 << 4) | (b1 >> 4));
      const b2 = header[i + 2];
      if (b2 !== undefined) {
        codes.push(((b1 & 0x0f) << 8) | b2);
      }
    }

    if (hasOddTrailing && codes.length > 0 && header.length % 3 === 0) {
      codes.pop();
    }
    if (codes.length === 0) {
      return '';
    }

    const dict: string[] = [];
    for (let i = 0; i < 256; i += 1) {
      dict.push(String.fromCharCode(i));
    }

    const firstCode = codes[0] ?? 0;
    let prev = dict[firstCode];
    if (prev === undefined) {
      return null;
    }
    let result = prev;

    for (let i = 1; i < codes.length; i += 1) {
      const code = codes[i] ?? 0;
      let entry: string;
      const existing = dict[code];
      if (existing !== undefined) {
        entry = existing;
      } else if (code === dict.length) {
        entry = prev + (prev[0] ?? '');
      } else {
        return null;
      }
      result += entry;
      if (dict.length <= 4095) {
        dict.push(prev + (entry[0] ?? ''));
      }
      prev = entry;
    }

    const outBytes = new Uint8Array(result.length);
    for (let i = 0; i < result.length; i += 1) {
      outBytes[i] = result.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(outBytes);
  } catch {
    return null;
  }
}

export function buildShareUrl(netlistText: string, baseHref: string): string {
  const cleanBase = baseHref.split('#')[0] ?? baseHref;
  const encoded = compressNetlist(netlistText);
  return `${cleanBase}#${HASH_PREFIX}${encodeURIComponent(encoded)}`;
}

export function parseNetlistFromHash(hash: string): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw.startsWith(HASH_PREFIX)) {
    return null;
  }
  try {
    const encoded = decodeURIComponent(raw.slice(HASH_PREFIX.length));
    return decompressNetlist(encoded);
  } catch {
    return null;
  }
}
