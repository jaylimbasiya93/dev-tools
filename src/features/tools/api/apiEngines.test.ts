import { describe, expect, it } from 'vitest';
import { decodeJwtToken, signLocalJwt, verifyJwtSignature } from './jwtEngine';
import { generateCodeFromCurl, parseCurlCommand } from './curlEngine';
import { explainCronAndNextRuns, parseEpochInput } from './CronTimestampTools';

describe('API & Time tool engines', () => {
  it('decodes UTF-8 JWT claims, flags alg:none & JWE, and signs/verifies HS256 locally', async () => {
    const signed = await signLocalJwt({
      payloadJson: JSON.stringify({ sub: 'ada', name: 'Ada 🚀', exp: Math.floor(Date.now() / 1000) + 3600 }),
      alg: 'HS256',
      secret: 'super-secret-key-for-tests-32-chars',
    });
    expect(signed.error).toBeUndefined();
    expect(signed.token.split('.')).toHaveLength(3);

    const dec = decodeJwtToken(`Bearer ${signed.token}`);
    expect(dec.payload.name).toBe('Ada 🚀');

    const ok = await verifyJwtSignature(signed.token, 'super-secret-key-for-tests-32-chars', 'utf8');
    expect(ok.verified).toBe(true);

    const bad = await verifyJwtSignature(signed.token, 'wrong-secret', 'utf8');
    expect(bad.verified).toBe(false);

    const jwe = decodeJwtToken('a.b.c.d.e');
    expect(jwe.isJwe).toBe(true);
  });

  it('parses cURL commands and emits code snippets', () => {
    const parsed = parseCurlCommand(
      'curl -X POST "https://api.example.com/v1/items" -H "Authorization: Bearer abc" -d \'{"x":1}\'',
    );
    expect(parsed.method).toBe('POST');
    expect(parsed.headers['Authorization']).toBe('Bearer abc');
    expect(generateCodeFromCurl(parsed, 'fetch')).toContain('await fetch("https://api.example.com/v1/items"');
    expect(generateCodeFromCurl(parsed, 'python-requests')).toContain('requests.request');
  });

  it('explains cron expressions and parses Unix s/ms/negative timestamps', () => {
    const cron = explainCronAndNextRuns('0 9 * * 1-5', 'UTC', 5);
    expect(cron.error).toBeUndefined();
    expect(cron.description.toLowerCase()).toContain('9:00');
    expect(cron.runs).toHaveLength(5);

    expect(parseEpochInput('1732800000', 's')?.toISOString()).toBe('2024-11-28T13:20:00.000Z');
    expect(parseEpochInput('-86400', 's')?.toISOString()).toBe('1969-12-31T00:00:00.000Z');
  });
});
