# Velomint Gap Analysis (Catalog vs. Existing 74 Tools)

Every existing tool slug is preserved (or 301-redirected if consolidated) to protect URL continuity. Overlapping tools are merged into unified multi-mode engines while retaining dedicated SEO landing routes where specified.

**Summary counts:**
- `exists-upgrade`: 38
- `merge-with-existing`: 21
- `missing-add`: 56

---

## A. JSON, Data & Formats

| Catalog Tool | Priority | Status | Existing Slug(s) / Target Slug | Notes |
|---|---|---|---|---|
| `json-formatter` | P0 | `exists-upgrade` | `json-formatter` | Merge `json-validator`, `json-minifier`, `response-viewer` as modes |
| `json-validator` / `json-minifier` | P0 | `merge-with-existing` | `json-formatter` (keep `/tools/json-validator`, `/tools/json-minifier` routes) | Pre-select Validate / Minify mode |
| `json-diff` | P1 | `missing-add` | `json-diff` | Semantic diff, RFC 6902 JSON Patch, ignore path/order |
| `json-to-code` | P0/P1 | `missing-add` | `json-to-code` (+ `/tools/json-to-typescript`, etc.) | TS, Zod, Kotlin, Swift, Java, Dart, Go, Python, C#, Rust, PHP, GraphQL, OpenAPI, SQL |
| `format-converter` | P1 | `exists-upgrade` + `merge-with-existing` | `format-converter` (upgrades `json-to-csv`, `csv-to-json`, `json-to-xml`, `xml-to-json`, `json-to-yaml`, `yaml-to-json`) | Unified any-to-any converter + dedicated SEO routes |
| `yaml-tool` | P1 | `exists-upgrade` | `yaml-formatter` | Format, validate, lint, multi-doc, YAML to env, k8s/GHA templates |
| `csv-tool` | P1 | `exists-upgrade` | `csv-tool` (linked with `csv-to-json`/`json-to-csv`) | Table sort/filter, SQLite WASM query on CSV, SQL/MD/HTML export |
| `xml-tool` | P2 | `exists-upgrade` | `xml-formatter` (merges `xml-validator`, `xml-minifier`) | `fast-xml-parser`, XPath tester, namespaces |
| `sql-formatter` | P1 | `exists-upgrade` | `sql-formatter` | 10+ dialects, keyword case, indent, minify |
| `sql-playground` | P2 | `missing-add` | `sql-playground` (upgrades/links `query-builder`, `database-schema-designer`) | In-browser SQLite WASM (`sql.js`) |
| `sql-to-er-diagram` | P2 | `missing-add` | `sql-to-er-diagram` | DDL to Mermaid ER diagram + SVG/PNG export |
| `jsonl-tool` | P1 | `missing-add` | `jsonl-tool` / `jsonl-dataset-tool` | Validate, JSON<->JSONL, dedupe, split, stats |
| `protobuf-tool` | P2 | `missing-add` | `protobuf-tool` | `.proto` to JSON Schema/TS + sample encode/decode |

## B. Web Development

| Catalog Tool | Priority | Status | Existing Slug(s) / Target Slug | Notes |
|---|---|---|---|---|
| `html-formatter` | P0 | `exists-upgrade` | `html-formatter` (merges `html-minifier`) | Prettier + HTML validator + HTML->JSX/MD + sandboxed preview + a11y |
| `css-tool` | P0 | `exists-upgrade` | `css-formatter` (merges `css-minifier`) | Beautify, minify, sort, SCSS/LESS, specificity, CSS-in-JS, Tailwind map |
| `js-ts-formatter` | P1 | `exists-upgrade` | `javascript-formatter` (merges `javascript-minifier`) | Prettier + real minification + TS type strip |
| `markdown-editor` | P1 | `exists-upgrade` | `markdown-formatter` (merges `markdown-to-html`, `html-to-markdown`) | Live split preview, DOMPurify, KaTeX, Mermaid, TOC, HTML/PDF export |
| `svg-optimizer` | P1 | `exists-upgrade` | `svg-optimizer` (merges `svg-viewer`, `svg-to-jsx`) | SVGO + sanitized viewer + React/Vue/Android Vector Drawable/SwiftUI export |
| `html-entities` / `string-escape` | P1 | `exists-upgrade` | `html-encoder-decoder` | HTML, URL, JS, JSON, XML, CSV, SQL, regex, shell escaping |
| `meta-tag-generator` & `og-preview` | P1 | `missing-add` | `meta-tag-generator` | Google, X, Facebook, LinkedIn, Slack, WhatsApp live card previews |
| `favicon-generator` | P1 | `missing-add` | `favicon-generator` | PNG/SVG/emoji -> multi-size ICO, PNG 16..512, manifest, ZIP |
| `robots-sitemap-generator` | P2 | `missing-add` | `robots-sitemap-generator` | Visual `robots.txt` + `sitemap.xml` builder |
| `htaccess-nginx-generator` | P2 | `missing-add` | `htaccess-nginx-generator` | Redirects, headers, caching, SPA fallback for Apache/Nginx/Vercel/Netlify |
| `csp-builder` | P2 | `missing-add` | `csp-builder` | Content-Security-Policy builder, presets, unsafe-source warnings |
| `gradient-generator` | P0 | `exists-upgrade` | `gradient-generator` | Linear/radial/conic/repeating, OKLCH, mesh, CSS/Tailwind/SwiftUI/Compose/Android XML |
| `box-shadow-generator` | P0 | `exists-upgrade` | `box-shadow-generator` | Multi-layer, inset, color, Material presets, CSS/Tailwind/SwiftUI/Compose |
| `border-radius-generator` | P0 | `exists-upgrade` | `border-radius-generator` | 4-corner & 8-value elliptical blob generator |
| `css-shape-generator` | P0 | `exists-upgrade` | `css-shape-generator` | Clip-path vertex editor + SVG blob/wave generator |
| `animation-generator` | P0 | `exists-upgrade` | `animation-generator` | Keyframes + cubic-bezier easing curve preview |
| `flexbox-generator` | P0 | `exists-upgrade` | `flexbox-generator` | Full container + per-item controls + Tailwind export |
| `grid-generator` | P0 | `exists-upgrade` | `grid-generator` | Columns/rows, areas, span, responsive breakpoints, Tailwind |
| `glassmorphism-neumorphism-filter` | P0 | `missing-add` | `css-effects-generator` | Glassmorphism, neumorphism, text-shadow, filter, backdrop-filter, scroll-snap, transform |
| `px-to-rem` | P0 | `exists-upgrade` | `px-to-rem` (upgrades `css-clamp-generator`) | px/rem/em/pt/vw/vh/%, Tailwind scale, fluid `clamp()`, type scale |
| `regex-tester` | P0 | `exists-upgrade` | `regex-tester` | Match highlights, groups, `regexp-tree` explain, worker timeout, replace/split, multi-lang export |
| `url-tool` | P1 | `exists-upgrade` | `url-encoder-decoder` | Parse, query builder, UTM builder, punycode, normalize |
| `http-reference` | P2 | `exists-upgrade` | `http-status-explorer` (merges `mime-type-finder`, `request-header-generator`) | Full HTTP status codes, headers, methods, MIME types, CORS, Cache-Control, Cookie builder |
| `responsive-breakpoint-tester` / `screen-size-checker` | P2 | `exists-upgrade` | `responsive-breakpoint-tester`, `screen-size-checker` | Enhanced viewport/media-query/safe-area diagnostics |

## C. API, Network & Backend

| Catalog Tool | Priority | Status | Existing Slug(s) / Target Slug | Notes |
|---|---|---|---|---|
| `api-playground` | P0 | `exists-upgrade` | `api-playground` / `rest-api-playground` | `uses_network: true`; tabs, collections, env vars, Postman/OpenAPI/cURL import, optional SSRF-safe `/api/proxy` |
| `curl-to-code` | P0 | `exists-upgrade` | `curl-to-code` (merges `api-request-builder`, `curl-builder`) | Bidirectional cURL <-> 15+ languages/clients |
| `graphql-tool` | P1 | `exists-upgrade` | `graphql-query-builder` | Format, validate, SDL->TS, execute (`uses_network`), introspection |
| `websocket-sse-tester` | P2 | `missing-add` | `websocket-sse-tester` | `uses_network: true`; WS/SSE client, log, export |
| `dns-lookup` | P2 | `missing-add` | `dns-lookup` | `uses_network: true`; DoH across public resolvers, SPF/DKIM/DMARC parser |
| `ip-cidr-tools` | P1 | `missing-add` | `ip-cidr-calculator` | IPv4/IPv6 CIDR, subnet splitter, aggregate, binary/hex |
| `user-agent-parser` | P2 | `missing-add` | `user-agent-parser` | Browser, OS, engine, device parser |
| `ssl-pem-decoder` | P1 | `missing-add` | `ssl-pem-decoder` | Decode X.509 PEM certificates & CSRs locally |
| `openapi-viewer` | P2 | `exists-upgrade` | `openapi-viewer` (merges `api-documentation-generator`) | Interactive OpenAPI 3/Swagger explorer |
| `jwt-decoder` | P0 | `exists-upgrade` | `jwt-decoder` (merges `jwt-inspector`) | Decode, verify (`jose` WebCrypto), sign, `exp`/`iat`/`nbf`, security warnings, history OFF |
| `mock-data-generator` | P1 | `exists-upgrade` | `api-mock-data-generator` (merges `mock-api-response-builder`) | Faker schema builder, 100k rows, seed, JSON/CSV/SQL/NDJSON |
| `cron-expression-generator` | P0 | `exists-upgrade` | `cron-expression-generator` (aliases `cron-expression-builder`) | `cronstrue` + `cron-parser`, next 20 runs, timezones, Unix/Quartz/AWS/K8s |
| `unix-timestamp-converter` | P0 | `exists-upgrade` | `unix-timestamp-converter` (merges `timestamp-converter`, `unix-time-converter`) | s/ms/µs/ns, ISO/RFC2822, tz search, math, Excel/FILETIME/.NET/Cocoa, code snippets |
| `timezone-converter` | P1 | `missing-add` | `timezone-converter` | Multi-city meeting overlap planner, DST-aware |

## D. Security & Crypto (All Local)

| Catalog Tool | Priority | Status | Existing Slug(s) / Target Slug | Notes |
|---|---|---|---|---|
| `hash-generator` | P0 | `exists-upgrade` | `hash-generator` | `hash-wasm`: MD5, SHA-1/2/3, BLAKE2/3, CRC32, xxHash, HMAC, file streaming, checksum verify |
| `password-generator` | P0 | `exists-upgrade` | `password-generator` | Rejection sampling, EFF passphrase, PIN, `zxcvbn-ts`, history OFF |
| `bcrypt-argon2` | P1 | `missing-add` | `bcrypt-argon2-generator` | Hash & verify bcrypt + argon2id via `hash-wasm`, history OFF |
| `encrypt-decrypt` | P1 | `missing-add` | `aes-rsa-encrypt-decrypt` | AES-GCM/CBC/CTR + PBKDF2, RSA/ECDSA/Ed25519 keygen/sign/verify |
| `totp-tool` | P2 | `missing-add` | `totp-generator` | `otpauth` TOTP/HOTP, QR, live window, history OFF |
| `secret-generators` | P1 | `missing-add` | `secret-generator` | API keys, JWT secrets, `.htpasswd`, random bytes |
| `uuid-generator` | P0 | `exists-upgrade` | `uuid-generator` | UUID v1/v3/v4/v5/v6/v7, ULID, NanoID, KSUID, CUID2, Snowflake, ObjectId, 10k bulk, decode |

## E. Text, Encoding & Utilities

| Catalog Tool | Priority | Status | Existing Slug(s) / Target Slug | Notes |
|---|---|---|---|---|
| `base64-encode-decode` | P0 | `exists-upgrade` | `base64-encode-decode` (merges `base64-encoder-decoder`, `image-to-base64`, `unicode-converter`, `ascii-converter`) | Hub: Base64/URL/32/58/85, hex/bin/oct, ROT13, Morse, Punycode, auto-detect, file/image |
| `diff-checker` | P0 | `exists-upgrade` | `diff-checker` (merges `text-compare`) | Side-by-side/inline, char/word/line/JSON, ignore ws/case, merge hunks, export patch/HTML |
| `text-tools` | P1 | `exists-upgrade` | `text-tools` (upgrades `slug-generator`, `lorem-ipsum-generator`) | Case converter, slugify, line tools, word/density, lorem ipsum, Unicode/homoglyph inspector, ASCII |
| `number-tools` | P1 | `missing-add` | `number-base-converter` | Base 2–36 BigInt, bitwise, IEEE-754 float, bytes SI/IEC, chmod, semver, aspect ratio |
| `line-endings-encoding` | P2 | `missing-add` | `line-endings-converter` | CRLF/LF, BOM, UTF-8/16/Latin-1, mojibake fixer |
| `devops-generators` | P2 | `missing-add` | `gitignore-license-generator` | `.gitignore`, `LICENSE`, conventional commits, git cheat sheet |
| `diagram-tool` | P1 | `missing-add` | `mermaid-diagram-editor` | Live Mermaid editor, templates, SVG/PNG export |

## F. Android

| Catalog Tool | Priority | Status | Target Slug |
|---|---|---|---|
| `android-icon-generator` | P1 | `missing-add` | `android-icon-generator` |
| `android-dp-px-converter` | P1 | `missing-add` | `android-dp-to-px` |
| `strings-converter` (shared Android/iOS/Flutter/JSON/CSV/PO) | P1 | `missing-add` | `mobile-strings-converter` |
| `android-color-theme-generator` | P1 | `missing-add` | `android-theme-generator` |
| `android-vector-drawable` | P1 | `missing-add` | `svg-to-vector-drawable` |
| `android-asset-exporter` | P2 | `missing-add` | `android-density-exporter` |
| `android-dev-reference` & `logcat-viewer` | P2 | `missing-add` | `android-dev-reference`, `logcat-viewer` |

## G. iOS

| Catalog Tool | Priority | Status | Target Slug |
|---|---|---|---|
| `ios-icon-generator` | P1 | `missing-add` | `ios-icon-generator` |
| `ios-pt-px-converter` | P1 | `missing-add` | `ios-pt-to-px` |
| `plist-converter` | P1 | `missing-add` | `plist-to-json` |
| `ios-color-assets` | P1 | `missing-add` | `ios-color-assets` |
| `ios-universal-links` | P2 | `missing-add` | `apple-app-site-association` |
| `mobileprovision-viewer` | P2 | `missing-add` | `mobileprovision-viewer` |
| `screenshot-framer` | P2 | `missing-add` | `device-mockup-framer` |

## H. Cross-Platform

| Catalog Tool | Priority | Status | Target Slug |
|---|---|---|---|
| `flutter-tools` (pubspec, Material 3 ThemeData, combined icon pack) | P1 | `missing-add` | `flutter-theme-generator`, `flutter-icon-generator` |
| `react-native-tools` (CSS->StyleSheet, Expo icon/splash) | P1 | `missing-add` | `css-to-react-native` |
| `design-tokens-converter` | P1 | `missing-add` | `design-tokens-converter` |

## I. AI & ML

| Catalog Tool | Priority | Status | Target Slug |
|---|---|---|---|
| `token-counter` | P0 | `missing-add` | `token-counter` |
| `llm-cost-calculator` | P0 | `missing-add` | `llm-cost-calculator` |
| `prompt-builder` | P1 | `missing-add` | `prompt-builder` |
| `tool-schema-generator` | P1 | `missing-add` | `tool-schema-generator` |
| `jsonl-dataset-tool` | P1 | `missing-add` | `jsonl-validator` |
| `rag-chunker` | P1 | `missing-add` | `rag-chunk-calculator` |
| `embedding-playground` | P2 | `missing-add` | `embedding-playground` |
| `sampling-visualizer` | P2 | `missing-add` | `llm-sampling-visualizer` |
| `model-memory-calculator` | P1 | `missing-add` | `llm-memory-calculator` |
| `ml-metrics-calculator` | P1 | `missing-add` | `ml-metrics-calculator` |
| `dataset-profiler` | P2 | `missing-add` | `dataset-profiler` |
| `ml-shape-tools` | P2 | `missing-add` | `ml-shape-calculator` |
| `notebook-tools` | P2 | `missing-add` | `ipynb-viewer-cleaner` |
| `pii-scanner` | P2 | `missing-add` | `pii-scanner` |
| `ai-reference` | P2 | `missing-add` | `ai-model-reference` |

## J. Design

| Catalog Tool | Priority | Status | Existing / Target Slug |
|---|---|---|---|
| `color-converter` | P0 | `exists-upgrade` | `color-converter` (upgrades `color-generator` + `color-contrast-checker`) |
| `palette-generator` | P1 | `missing-add` | `palette-generator` |
| `type-scale-generator` | P1 | `missing-add` | `type-scale-generator` |
| `image-compressor` | P0/P1 | `missing-add` | `image-compressor` |
| `qr-code-generator` | P1 | `exists-upgrade` | `qr-code-generator` (aliases `qr-generator`) |
| `icon-tools` | P2 | `missing-add` | `icon-converter` |
| `layout-calculators` | P1 | `missing-add` | `layout-calculators` |

## K. DevOps & Productivity

| Catalog Tool | Priority | Status | Existing / Target Slug |
|---|---|---|---|
| `dockerfile-compose-k8s` | P2 | `missing-add` | `dockerfile-generator`, `k8s-yaml-generator` |
| `github-actions-generator` | P2 | `missing-add` | `github-actions-generator` |
| `env-manager` | P1 | `exists-upgrade` | `environment-variable-manager` |
| `nginx-config-generator` | P2 | `missing-add` | `nginx-config-generator` |
| `chmod-semver-calculator` | P2 | `missing-add` | `chmod-calculator`, `semver-checker` |
| `ssh-key-generator` | P2 | `missing-add` | `ssh-key-generator` |
