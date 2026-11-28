export interface SmartPasteMatch {
  slug: string;
  name: string;
  confidence: number;
  reason: string;
}

const JWT_RE = /^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_OKLCH_RE = /^(rgb|rgba|hsl|hsla|oklch|oklab|lch|lab)\(/i;
const CRON_5_RE = /^(\*|[0-9,\-/*]+)\s+(\*|[0-9,\-/*]+)\s+(\*|[0-9,\-/*]+)\s+(\*|[0-9,\-/*A-Za-z]+)\s+(\*|[0-9,\-/*A-Za-z]+)$/;
const EPOCH_RE = /^-?\d{10}(\d{3})?(\d{3})?(\d{3})?$/;
const URL_RE = /^https?:\/\/[^\s]+$/i;
const BASE64_RE = /^[A-Za-z0-9+/]{12,}={0,2}$/;
const HEX_HASH_RE = /^[a-f0-9]{32}$|^[a-f0-9]{40}$|^[a-f0-9]{64}$|^[a-f0-9]{128}$/i;

export function detectSmartPaste(raw: string): SmartPasteMatch[] {
  const input = raw.trim();
  if (!input) return [];

  const matches: SmartPasteMatch[] = [];
  const push = (slug: string, name: string, confidence: number, reason: string) => {
    matches.push({ slug, name, confidence, reason });
  };

  if (JWT_RE.test(input) || (input.startsWith('Bearer ') && JWT_RE.test(input.slice(7).trim()))) {
    push('jwt-decoder', 'JWT Decoder & Verifier', 0.99, 'Looks like a 3-part JSON Web Token');
  }

  if (/^curl\s+/i.test(input)) {
    push('curl-to-code', 'cURL to Code Converter', 0.98, 'Starts with a cURL command');
    push('api-playground', 'API Playground', 0.85, 'Import cURL into REST client');
  }

  if ((input.startsWith('{') && input.endsWith('}')) || (input.startsWith('[') && input.endsWith(']'))) {
    try {
      JSON.parse(input);
      push('json-formatter', 'JSON Formatter & Validator', 0.97, 'Valid JSON payload');
      push('json-to-typescript', 'JSON to TypeScript', 0.82, 'Generate TypeScript types from JSON');
      push('json-to-yaml', 'JSON to YAML Converter', 0.78, 'Convert JSON to YAML');
    } catch {
      push('json-formatter', 'JSON Formatter & Validator', 0.86, 'Looks like malformed JSON (can auto-fix)');
    }
  }

  if (/^-----BEGIN (CERTIFICATE|CERTIFICATE REQUEST|PUBLIC KEY|PRIVATE KEY)-----/.test(input)) {
    push('ssl-pem-decoder', 'SSL / PEM Decoder', 0.98, 'PEM encoded certificate or key');
  }

  if (/<svg[\s>]/i.test(input)) {
    push('svg-optimizer', 'SVG Optimizer', 0.95, 'Contains SVG markup');
  } else if (/^<!doctype html|^<html|^<(div|section|header|main|p|table|form)[\s>]/i.test(input)) {
    push('html-formatter', 'HTML Formatter & Validator', 0.92, 'Contains HTML markup');
  } else if (/^<\?xml|^<[A-Za-z_][\w.-]*[\s>]/.test(input)) {
    push('xml-tool', 'XML Formatter & XPath', 0.88, 'Looks like XML markup');
  }

  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)\s+/i.test(input)) {
    push('sql-formatter', 'SQL Formatter', 0.9, 'Looks like a SQL query or DDL');
  }

  if (HEX_COLOR_RE.test(input) || RGB_OKLCH_RE.test(input)) {
    push('color-converter', 'Color Converter & Contrast', 0.96, 'CSS color value detected');
  }

  if (UUID_RE.test(input) || ULID_RE.test(input)) {
    push('uuid-generator', 'UUID & ID Generator', 0.95, 'UUID or ULID identifier');
  }

  if (CRON_5_RE.test(input)) {
    push('cron-expression-generator', 'Cron Expression Generator', 0.94, '5-field cron schedule');
  }

  if (EPOCH_RE.test(input)) {
    push('unix-timestamp-converter', 'Unix Timestamp Converter', 0.9, 'Numeric Unix epoch timestamp');
  }

  if (URL_RE.test(input)) {
    push('url-tool', 'URL Parser & Query Builder', 0.89, 'HTTP/HTTPS URL');
    push('qr-code-generator', 'QR Code Generator', 0.7, 'Create a QR code for this URL');
  }

  if (HEX_HASH_RE.test(input)) {
    push('hash-generator', 'Hash Generator & Verifier', 0.78, 'Hex cryptographic digest');
  }

  if (BASE64_RE.test(input) && input.length % 4 === 0 && !input.includes(' ')) {
    push('base64-encode-decode', 'Base64 Encode & Decode', 0.8, 'Base64-encoded string');
  }

  if (/^[A-Z0-9_]+=[^\n]+(\n[A-Z0-9_#]+=*[^\n]*)*$/m.test(input) && input.includes('=') && !input.includes('{')) {
    push('environment-variable-manager', '.env Manager & Diff', 0.76, 'KEY=VALUE environment lines');
  }

  if (input.includes('\n') && /^[a-zA-Z0-9_-]+:\s*.+/m.test(input) && !input.startsWith('{')) {
    push('yaml-tool', 'YAML Formatter & Linter', 0.74, 'Key-value YAML structure');
  }

  return matches
    .sort((a, b) => b.confidence - a.confidence)
    .filter((m, idx, arr) => arr.findIndex((x) => x.slug === m.slug) === idx)
    .slice(0, 5);
}
