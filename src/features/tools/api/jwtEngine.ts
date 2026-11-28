import * as jose from 'jose';
import type { ToolProblem } from '@/tools/types';

export interface DecodedJwt {
  headerRaw: string;
  payloadRaw: string;
  signatureRaw: string;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  isJwe: boolean;
  warnings: ToolProblem[];
  timestamps: {
    claim: string;
    label: string;
    unix: number;
    iso: string;
    relative: string;
    status?: 'valid' | 'expired' | 'future';
  }[];
  error?: string;
}

function base64UrlToUint8Array(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64u.length / 4) * 4, '=');
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importHmacSecret(bytes: Uint8Array, alg: string) {
  // Using JWK import avoids cross-realm Uint8Array instanceof mismatches in jsdom/worker environments.
  return jose.importJWK({ kty: 'oct', k: uint8ArrayToBase64Url(bytes) }, alg);
}

function decodeBase64UrlUtf8(b64u: string): string {
  const bytes = base64UrlToUint8Array(b64u);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function formatRelative(targetSec: number, nowSec: number): string {
  const diff = targetSec - nowSec;
  const abs = Math.abs(diff);
  const unit =
    abs >= 86400
      ? `${Math.round(abs / 86400)}d`
      : abs >= 3600
        ? `${Math.round(abs / 3600)}h`
        : abs >= 60
          ? `${Math.round(abs / 60)}m`
          : `${Math.round(abs)}s`;
  return diff >= 0 ? `in ${unit}` : `${unit} ago`;
}

export function decodeJwtToken(rawToken: string): DecodedJwt {
  const cleaned = rawToken.trim().replace(/^Bearer\s+/i, '');
  const empty: DecodedJwt = {
    headerRaw: '',
    payloadRaw: '',
    signatureRaw: '',
    header: {},
    payload: {},
    isJwe: false,
    warnings: [],
    timestamps: [],
  };

  if (!cleaned) return empty;
  const parts = cleaned.split('.');
  if (parts.length === 5) {
    return {
      ...empty,
      isJwe: true,
      error: 'Encrypted JWT (JWE, 5 segments) detected — payload is encrypted and cannot be decoded without the decryption key.',
    };
  }
  if (parts.length !== 3) {
    return {
      ...empty,
      error: `Expected 3 dot-separated JWT segments, found ${parts.length}.`,
    };
  }

  try {
    const header = JSON.parse(decodeBase64UrlUtf8(parts[0])) as Record<string, unknown>;
    const payload = JSON.parse(decodeBase64UrlUtf8(parts[1])) as Record<string, unknown>;
    const warnings: ToolProblem[] = [];

    if (String(header.alg || '').toLowerCase() === 'none') {
      warnings.push({
        line: 1,
        col: 1,
        severity: 'error',
        rule: 'alg-none',
        message: 'Token uses "alg": "none" (unsigned). Reject unsigned tokens in production.',
      });
    }
    if (typeof payload.exp !== 'number') {
      warnings.push({
        line: 1,
        col: 1,
        severity: 'warning',
        rule: 'missing-exp',
        message: 'Payload has no "exp" expiration claim — token may never expire.',
      });
    } else if (typeof payload.iat === 'number' && payload.exp - payload.iat > 86400 * 30) {
      warnings.push({
        line: 1,
        col: 1,
        severity: 'warning',
        rule: 'long-lifetime',
        message: 'Token lifetime exceeds 30 days. Prefer shorter-lived access tokens with refresh rotation.',
      });
    }
    for (const k of ['password', 'secret', 'ssn', 'creditCard']) {
      if (k in payload) {
        warnings.push({
          line: 1,
          col: 1,
          severity: 'warning',
          rule: 'sensitive-claim',
          message: `Sensitive-looking key "${k}" in JWT payload. Standard JWS payloads are readable by anyone.`,
        });
      }
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const timestamps: DecodedJwt['timestamps'] = [];
    for (const [claim, label] of [
      ['exp', 'Expires (exp)'],
      ['iat', 'Issued At (iat)'],
      ['nbf', 'Not Before (nbf)'],
    ] as const) {
      const v = payload[claim];
      if (typeof v === 'number' && Number.isFinite(v)) {
        const status =
          claim === 'exp'
            ? v < nowSec
              ? 'expired'
              : 'valid'
            : claim === 'nbf' && v > nowSec
              ? 'future'
              : undefined;
        timestamps.push({
          claim,
          label,
          unix: v,
          iso: new Date(v * 1000).toISOString(),
          relative: formatRelative(v, nowSec),
          status,
        });
      }
    }

    return {
      headerRaw: JSON.stringify(header, null, 2),
      payloadRaw: JSON.stringify(payload, null, 2),
      signatureRaw: parts[2],
      header,
      payload,
      isJwe: false,
      warnings,
      timestamps,
    };
  } catch (e) {
    return {
      ...empty,
      error: e instanceof Error ? `Failed to decode Base64URL JSON: ${e.message}` : 'Malformed JWT',
    };
  }
}

export async function verifyJwtSignature(
  token: string,
  secretOrKey: string,
  secretFormat: 'utf8' | 'base64' | 'hex',
): Promise<{ verified: boolean; message: string }> {
  const cleaned = token.trim().replace(/^Bearer\s+/i, '');
  if (!cleaned) return { verified: false, message: 'No token provided' };
  const decoded = decodeJwtToken(cleaned);
  if (decoded.error) return { verified: false, message: decoded.error };

  const alg = String(decoded.header.alg || '');
  if (!alg || alg.toLowerCase() === 'none') {
    return { verified: false, message: 'Cannot verify unsigned alg:none token.' };
  }

  try {
    let key: unknown;
    if (alg.startsWith('HS')) {
      const secretBytes =
        secretFormat === 'base64'
          ? base64UrlToUint8Array(secretOrKey.trim().replace(/=+$/, ''))
          : secretFormat === 'hex'
            ? new Uint8Array(
                secretOrKey
                  .trim()
                  .replace(/^0x/i, '')
                  .match(/.{1,2}/g)
                  ?.map((b) => parseInt(b, 16)) ?? [],
              )
            : new TextEncoder().encode(secretOrKey);
      key = await importHmacSecret(secretBytes, alg);
    } else if (secretOrKey.trim().startsWith('{')) {
      key = await jose.importJWK(JSON.parse(secretOrKey.trim()) as jose.JWK, alg);
    } else {
      key = await jose.importSPKI(secretOrKey.trim(), alg);
    }

    await jose.jwtVerify(cleaned, key as jose.CryptoKey | Uint8Array);
    return { verified: true, message: `Valid ${alg} signature (claims and timing verified).` };
  } catch (e) {
    return {
      verified: false,
      message: e instanceof Error ? e.message : 'Signature verification failed',
    };
  }
}

export async function signLocalJwt(params: {
  payloadJson: string;
  alg: 'HS256' | 'HS384' | 'HS512';
  secret: string;
}): Promise<{ token: string; error?: string }> {
  try {
    const payload = JSON.parse(params.payloadJson) as jose.JWTPayload;
    const keyBytes = new TextEncoder().encode(params.secret || 'dev-secret-change-me');
    const key = await importHmacSecret(keyBytes, params.alg);
    const token = await new jose.SignJWT(payload)
      .setProtectedHeader({ alg: params.alg, typ: 'JWT' })
      .sign(key);
    return { token };
  } catch (e) {
    return { token: '', error: e instanceof Error ? e.message : 'Failed to sign JWT' };
  }
}
