import type { NextConfig } from 'next';

const LEGACY_TOOL_CANONICAL_REDIRECTS: Array<[string, string]> = [
  ['base64-encoder-decoder', 'base64-encode-decode'],
  ['qr-generator', 'qr-code-generator'],
  ['cron-expression-builder', 'cron-expression-generator'],
  ['timestamp-converter', 'unix-timestamp-converter'],
  ['unix-time-converter', 'unix-timestamp-converter'],
  ['text-compare', 'diff-checker'],
  ['jwt-inspector', 'jwt-decoder'],
  ['rest-api-playground', 'api-playground'],
  ['api-request-builder', 'curl-to-code'],
  ['curl-builder', 'curl-to-code'],
  ['color-generator', 'color-converter'],
  ['css-clamp-generator', 'px-to-rem'],
  ['response-viewer', 'json-formatter'],
  ['api-documentation-generator', 'openapi-viewer'],
  ['http-status-explorer', 'http-reference'],
  ['mime-type-finder', 'http-reference'],
  ['request-header-generator', 'http-reference'],
  ['slug-generator', 'text-tools'],
  ['lorem-ipsum-generator', 'text-tools'],
  ['unicode-converter', 'text-tools'],
  ['ascii-converter', 'text-tools'],
  ['url-encoder-decoder', 'url-tool'],
  ['html-encoder-decoder', 'html-entities'],
  ['javascript-formatter', 'js-ts-formatter'],
  ['javascript-minifier', 'js-ts-formatter'],
  ['markdown-formatter', 'markdown-editor'],
  ['yaml-formatter', 'yaml-tool'],
  ['xml-formatter', 'xml-tool'],
  ['xml-validator', 'xml-tool'],
  ['xml-minifier', 'xml-tool'],
  ['css-formatter', 'css-tool'],
  ['api-mock-data-generator', 'mock-data-generator'],
  ['mock-api-response-builder', 'mock-data-generator'],
];

const LEGACY_ROOT_TOOL_SLUGS = [
  'json-formatter', 'json-validator', 'json-minifier',
  'xml-formatter', 'xml-validator', 'xml-minifier',
  'html-formatter', 'html-minifier',
  'css-formatter', 'css-minifier',
  'javascript-formatter', 'javascript-minifier',
  'sql-formatter', 'yaml-formatter', 'markdown-formatter',
  'base64-encoder-decoder', 'url-encoder-decoder', 'html-encoder-decoder',
  'jwt-decoder', 'unicode-converter', 'ascii-converter',
  'uuid-generator', 'password-generator', 'hash-generator',
  'lorem-ipsum-generator', 'api-mock-data-generator', 'slug-generator',
  'color-generator', 'qr-generator',
  'json-to-csv', 'csv-to-json', 'json-to-xml', 'xml-to-json',
  'json-to-yaml', 'yaml-to-json', 'markdown-to-html', 'html-to-markdown',
  'regex-tester', 'cron-expression-builder', 'timestamp-converter',
  'unix-time-converter', 'diff-checker', 'text-compare',
  'api-request-builder', 'http-status-explorer', 'mime-type-finder', 'jwt-inspector',
  'rest-api-playground', 'graphql-query-builder', 'api-documentation-generator',
  'openapi-viewer', 'mock-api-response-builder', 'environment-variable-manager',
  'json-schema-builder', 'database-schema-designer', 'query-builder',
  'curl-builder', 'request-header-generator', 'response-viewer',
  'flexbox-generator', 'grid-generator', 'box-shadow-generator',
  'border-radius-generator', 'gradient-generator', 'animation-generator',
  'css-clamp-generator', 'css-shape-generator',
  'svg-optimizer', 'svg-viewer', 'svg-to-jsx', 'image-to-base64',
  'color-contrast-checker', 'responsive-breakpoint-tester', 'screen-size-checker',
];

const LEGACY_CATEGORY_REDIRECTS: Array<[string, string]> = [
  ['/json-tools', '/categories/data'],
  ['/jwt-tools', '/categories/api'],
  ['/encoding-tools', '/categories/text'],
  ['/hash-tools', '/categories/security'],
  ['/regex-tools', '/categories/web'],
  ['/uuid-tools', '/categories/security'],
  ['/sql-tools', '/categories/data'],
  ['/html-tools', '/categories/web'],
  ['/css-tools', '/categories/web'],
  ['/xml-tools', '/categories/data'],
  ['/yaml-tools', '/categories/data'],
  ['/categories/formatting', '/categories/data'],
  ['/categories/encoding', '/categories/text'],
  ['/categories/generators', '/categories/security'],
  ['/categories/converters', '/categories/data'],
  ['/categories/utilities', '/categories/web'],
  ['/categories/advanced', '/categories/api'],
  ['/categories/css', '/categories/web'],
  ['/categories/frontend', '/categories/web'],
];

const aliasMap = new Map(LEGACY_TOOL_CANONICAL_REDIRECTS);

const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https:",
  "style-src 'self' 'unsafe-inline' https:",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' https: wss:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: cspHeader },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
    ];
  },
  async redirects() {
    const toolCanonical = LEGACY_TOOL_CANONICAL_REDIRECTS.map(([from, to]) => ({
      source: `/tools/${from}`,
      destination: `/tools/${to}`,
      permanent: true,
    }));

    const rootLegacy = LEGACY_ROOT_TOOL_SLUGS.map((slug) => ({
      source: `/${slug}`,
      destination: `/tools/${aliasMap.get(slug) ?? slug}`,
      permanent: true,
    }));

    const categoryLegacy = LEGACY_CATEGORY_REDIRECTS.map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));

    return [...toolCanonical, ...rootLegacy, ...categoryLegacy];
  },
};

export default nextConfig;
