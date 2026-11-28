export interface GuideArticle {
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  dateModified: string;
  relatedTools: string[];
  sections: { heading: string; body: string }[];
}

export const GUIDES: GuideArticle[] = [
  {
    slug: 'json-vs-yaml-vs-toml',
    title: 'JSON vs YAML vs TOML: Choosing the Right Config and Data Format',
    description: 'Practical differences between JSON, YAML, and TOML for APIs, Kubernetes, CI workflows, and application configuration.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['json-formatter', 'json-to-yaml', 'yaml-to-json'],
    sections: [
      {
        heading: 'When to pick JSON',
        body: 'JSON (RFC 8259) is strict, unambiguous, and supported natively by every modern language and browser. It lacks comments and trailing commas, which makes it less ergonomic for human-edited configs, though JSONC and JSON5 bridge that gap for local developer tooling. Use JSON for HTTP APIs, webhooks, structured LLM outputs, and machine-generated interchange.',
      },
      {
        heading: 'When to pick YAML',
        body: 'YAML excels at multi-line strings, comments, anchors, and deep nested configurations such as Kubernetes manifests and GitHub Actions workflows. Watch out for implicit type coercion pitfalls in older YAML 1.1 parsers (for example unquoted `NO` or `on` turning into booleans) and strict space-only indentation.',
      },
      {
        heading: 'When to pick TOML',
        body: 'TOML is explicit, supports comments, avoids whitespace-sensitivity bugs, and maps cleanly to flat and moderately nested configuration files such as Cargo.toml, pyproject.toml, and Hugo configs. Very deep nesting is verbose in TOML compared to YAML.',
      },
    ],
  },
  {
    slug: 'how-jwt-works-and-common-mistakes',
    title: 'How JWT Works and Common Security Mistakes',
    description: 'Understand JWT header, payload, signature verification, Base64URL encoding, and how to prevent alg:none and key confusion.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['jwt-decoder', 'base64-encode-decode', 'hash-generator'],
    sections: [
      {
        heading: 'Anatomy of a signed JWT (JWS)',
        body: 'A compact JWS consists of three Base64URL-encoded segments separated by dots: header, payload, and signature. Because Base64URL is encoding rather than encryption, anyone holding the token can inspect its claims locally. Use JWE if the payload itself must stay confidential.',
      },
      {
        heading: 'Decoding vs verifying',
        body: 'Decoding reads the header and payload claims without checking authenticity. Verification recomputes or checks the cryptographic signature against an expected HMAC secret (HS256/384/512) or asymmetric public key (RS256, ES256, EdDSA) and validates `exp`, `nbf`, `iss`, and `aud`.',
      },
      {
        heading: 'Common production mistakes',
        body: 'Never accept `alg: none` in production. Pin the expected algorithm on the verifier so an attacker cannot trick an RS256 verifier into treating a public key as an HS256 shared secret. Keep access token lifetimes short and never place passwords or sensitive PII in standard JWT payloads.',
      },
    ],
  },
  {
    slug: 'uuid-v4-vs-v7-vs-ulid',
    title: 'UUID v4 vs UUID v7 vs ULID: Database Primary Keys Explained',
    description: 'Compare randomness, B-tree index locality, timestamp extraction, and string lengths across UUID v4, UUID v7, and ULID.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['uuid-generator', 'unix-timestamp-converter', 'hash-generator'],
    sections: [
      {
        heading: 'UUID v4: pure randomness, fragmented indexes',
        body: 'UUID v4 places 122 random bits into a 128-bit identifier. Collision risk is negligible with a CSPRNG, making it safe for distributed generation without coordination. However, random distribution causes B-tree page splits and cache churn when used as a clustered primary key on large tables.',
      },
      {
        heading: 'UUID v7: time-ordered standard (RFC 9562)',
        body: 'UUID v7 encodes a 48-bit Unix millisecond timestamp in the most significant bits followed by random bits. New rows append sequentially to database B-tree indexes while retaining standard 36-character UUID syntax and native PostgreSQL `uuid` column compatibility.',
      },
      {
        heading: 'ULID: compact 26-character Base32',
        body: 'ULID combines a 48-bit millisecond timestamp with 80 random bits encoded in Crockford Base32 (`26` characters, URL-safe, case-insensitive, lexicographically sortable). Choose UUID v7 when your database has a native UUID type and ULID when compact string IDs are preferred.',
      },
    ],
  },
  {
    slug: 'regex-cheat-sheet',
    title: 'JavaScript Regular Expressions Cheat Sheet & Pitfalls',
    description: 'Practical reference for anchors, character classes, lookarounds, named capture groups, flags, and avoiding catastrophic backtracking.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['regex-tester', 'diff-checker'],
    sections: [
      {
        heading: 'Essential tokens and anchors',
        body: 'Use `^` and `$` when validating whole strings rather than searching substrings. Prefer explicit character classes like `[^\\s]+` over greedy `.*`, and use `(?:...)` non-capturing groups when you do not need backreferences.',
      },
      {
        heading: 'Named capture groups and replacement',
        body: 'Write `(?<name>pattern)` to name a capture group and reference it as `$<name>` in `String.prototype.replace` or inspect `match.groups.name`.',
      },
      {
        heading: 'Preventing catastrophic backtracking (ReDoS)',
        body: 'Nested quantifiers such as `(a+)+` or overlapping alternations `(a|aa)+` can trigger exponential runtime on non-matching input. Keep quantifiers unambiguous, bound input length, and test edge cases in a Web Worker-protected tester.',
      },
    ],
  },
  {
    slug: 'cron-expression-cheat-sheet',
    title: 'Cron Expression Cheat Sheet: Unix, Quartz, Kubernetes and Timezones',
    description: 'Quick guide to 5-field and 6-field cron syntax, step operators, weekday ranges, and daylight saving time edge cases.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['cron-expression-generator', 'unix-timestamp-converter'],
    sections: [
      {
        heading: '5-field Unix cron layout',
        body: 'Standard Unix cron reads left to right: `minute (0-59) hour (0-23) day-of-month (1-31) month (1-12) day-of-week (0-6)`. Operators include `*` (every), `,` (list), `-` (range), and `/` (step, e.g. `*/15`).',
      },
      {
        heading: 'Timezone and DST traps',
        body: 'Running a job at `30 2 * * *` in a local timezone with Daylight Saving Time can skip an execution during spring-forward or fire twice during fall-back. Prefer `UTC` for server schedules whenever possible.',
      },
      {
        heading: 'Dialect differences',
        body: 'GitHub Actions and standard crontab use 5 fields in UTC. Quartz and Spring add a leading seconds field (6 fields). Kubernetes CronJobs support an optional `spec.timeZone` field.',
      },
    ],
  },
  {
    slug: 'px-vs-rem-vs-em',
    title: 'CSS Units Guide: px vs rem vs em and Fluid clamp()',
    description: 'When to use px, rem, em, and viewport units, plus how fluid clamp() scales typography cleanly without breakpoints.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['px-to-rem', 'css-formatter', 'responsive-breakpoint-tester'],
    sections: [
      {
        heading: 'Why rem is the default for typography',
        body: '`rem` scales relative to the root `<html>` font size (16px by default). When a user increases their browser default font size for readability, `rem` typography and spacing scale respectfully while `px` stays fixed.',
      },
      {
        heading: 'When em and px still belong',
        body: 'Use `px` for hairline borders (`1px`) and fixed-size icon strokes. Use `em` when a component’s padding or icon spacing should scale proportionally with its own local `font-size`.',
      },
      {
        heading: 'Fluid scaling with clamp()',
        body: '`clamp(min, preferred, max)` interpolates smoothly between a minimum and maximum size across viewport widths using a linear `rem + vw` preferred expression.',
      },
    ],
  },
  {
    slug: 'android-adaptive-icons-explained',
    title: 'Android Adaptive Icons Explained: 108dp Canvas, Safe Zones and Monochrome',
    description: 'Understand Android adaptive launcher icon layers, 66dp safe zones, mask shapes, and Android 13+ monochrome themed icons.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['svg-optimizer', 'image-compressor', 'color-converter'],
    sections: [
      {
        heading: '108dp canvas and 66dp safe zone',
        body: 'Android adaptive icons separate foreground and background drawables on a `108×108 dp` canvas (`432×432 px` at `xxxhdpi`). Device OEMs apply different masks (circle, squircle, rounded square, teardrop) over the center `72×72 dp` viewport, while keeping critical artwork inside the central `66×66 dp` safe zone. // VERIFY against current Android adaptive icon documentation.',
      },
      {
        heading: 'Monochrome layer for Android 13+',
        body: 'Providing a `<monochrome>` layer inside `ic_launcher.xml` allows Material You themed icons on Android 13+ (API 33+) to tint your foreground silhouette cleanly. // VERIFY against current Android 13+ icon docs.',
      },
    ],
  },
  {
    slug: 'ios-app-icon-sizes-and-xcode-asset-catalogs',
    title: 'iOS App Icon Sizes and Xcode Asset Catalogs (AppIcon.appiconset)',
    description: 'How single-size 1024x1024 Xcode app icons work alongside legacy sizes, no-alpha rules, and dark/tinted iOS variants.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['image-compressor', 'color-converter', 'svg-optimizer'],
    sections: [
      {
        heading: 'Single 1024×1024 icon vs legacy matrix',
        body: 'Modern Xcode supports generating all iOS deployment icon sizes from a single `1024×1024` PNG declared in `AppIcon.appiconset/Contents.json`, while older Xcode configurations or multi-platform targets may still include explicit `@2x`/`@3x` slots. // VERIFY against current Apple HIG and Xcode release notes.',
      },
      {
        heading: 'No alpha channel and corner masking',
        body: 'App Store icons must be opaque RGB PNGs without transparency (no alpha channel) and should remain square — iOS applies the rounded squircle mask automatically at render time.',
      },
    ],
  },
  {
    slug: 'how-llm-tokens-work',
    title: 'How LLM Tokens Work: BPE Encodings, Context Windows and Estimates',
    description: 'Learn what subword tokens are, why OpenAI o200k_base counts differ from Claude or Gemini, and how to trim prompt bloat.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['token-counter', 'llm-cost-calculator', 'json-minifier'],
    sections: [
      {
        heading: 'Tokens are subword pieces, not words',
        body: 'Modern language models split text using Byte-Pair Encoding (BPE) or SentencePiece vocabularies. Common English words take one token, while punctuation, JSON formatting, non-Latin scripts, and rare identifiers split into multiple tokens.',
      },
      {
        heading: 'Exact tokenizers vs estimates',
        body: 'Because OpenAI publishes `o200k_base` and `cl100k_base` vocabularies, client-side tools can compute exact token IDs offline. Models from Anthropic, Google, and others use distinct tokenizers, so offline counts for those providers should be treated as estimates unless queried via their official token-counting APIs.',
      },
    ],
  },
  {
    slug: 'how-to-estimate-llm-api-cost',
    title: 'How to Estimate LLM API Cost: Input, Output, Caching and Batching',
    description: 'Model monthly LLM API spend accurately across input/output asymmetries, prompt caching hit rates, and batch discounts.',
    datePublished: '2026-11-28',
    dateModified: '2026-11-28',
    relatedTools: ['llm-cost-calculator', 'token-counter'],
    sections: [
      {
        heading: 'Output tokens usually dominate cost',
        body: 'Most LLM APIs price output tokens 3x to 8x higher than input tokens. Keeping generated responses concise or structured often yields larger cost reductions than trimming short user prompts.',
      },
      {
        heading: 'Prompt caching and batch APIs',
        body: 'When requests share a long static system prompt or repository context, prompt caching lowers repeated input token rates dramatically. Offline evaluation or classification jobs that tolerate async turnaround can often use batch endpoints at reduced pricing — always verify current provider terms.',
      },
    ],
  },
];

export function getGuide(slug: string): GuideArticle | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
