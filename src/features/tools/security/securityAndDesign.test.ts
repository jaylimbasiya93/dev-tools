import { describe, expect, it } from 'vitest';
import { generateUnbiasedPassword } from '../security/SecurityTools';
import { encodeDecodeTransform } from '../text/TextDiffEncodingTools';
import { convertColorFormats } from '../design/DesignTools';
import { estimateNonOpenAiTokens } from '../ai/AiCoreTools';
import { detectSmartPaste } from '@/tools/detectors';

describe('Security, Encoding, Design, AI & Smart Paste', () => {
  it('generates passwords meeting length and character constraints', () => {
    const pw = generateUnbiasedPassword({
      length: 24,
      upper: true,
      lower: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
      requireEach: true,
    });
    expect(pw).toHaveLength(24);
    expect(/[0O1lI]/.test(pw)).toBe(false);
  });

  it('round-trips UTF-8 across Base64, Base64URL, Base32, Base58, Hex, Binary, and HTML entities', () => {
    const sample = 'NexaTools 🚀';
    for (const fmt of ['base64', 'base64url', 'base32', 'base58', 'hex', 'binary', 'url', 'html'] as const) {
      const enc = encodeDecodeTransform(sample, fmt, 'encode');
      const dec = encodeDecodeTransform(enc.output, fmt, 'decode');
      expect(dec.output).toBe(sample);
    }
  });

  it('converts colors to OKLCH, Display-P3, SwiftUI, Compose, and Android XML', () => {
    const c = convertColorFormats('#2ee6a6');
    expect(c).not.toBeNull();
    expect(c!.oklch).toContain('oklch(');
    expect(c!.p3).toContain('color(display-p3');
    expect(c!.androidXml).toContain('#2EE6A6');
  });

  it('estimates non-OpenAI tokens and detects Smart Paste inputs', () => {
    expect(estimateNonOpenAiTokens('Hello world!', 'estimate_chars_div_4')).toBe(3);
    expect(detectSmartPaste('{"a":1}')[0]?.slug).toBe('json-formatter');
    expect(detectSmartPaste('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3OCJ9.abc')[0]?.slug).toBe('jwt-decoder');
    expect(detectSmartPaste('curl https://example.com')[0]?.slug).toBe('curl-to-code');
  });
});
