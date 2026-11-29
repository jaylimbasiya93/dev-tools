# NexaTools (`nexatools.site`) Overhaul Progress

> Note: Phase 0 audited the original Velomint SPA. In Phase 1+, the project migrated to **Next.js App Router (SSG)** and rebranded to **NexaTools** (`https://nexatools.site`).

## Phase 0: Audit & Inventory — COMPLETE (`75c6422`)
- [x] Inspected framework, router, bundler, state management, editor usage, and all 74 registered tools.
- [x] Audited `dist/` bundle sizes (`152.58 KB` gz initial JS) and raw HTML output across `/` and 5 tool routes.
- [x] Identified bugs/security gaps (broken UUID regenerate, GraphQL/Mock API render-time `JSON.parse` crashes, unsanitized Markdown/SVG `dangerouslySetInnerHTML`, modulo bias in password generator, fake testimonials in `HomePage.tsx`).
- [x] Produced [docs/TOOLS_INVENTORY.md](docs/TOOLS_INVENTORY.md) and [docs/GAP_ANALYSIS.md](docs/GAP_ANALYSIS.md).

## Phase 1: Architecture, Next.js SSG & NexaTools Rebrand — COMPLETE
- [x] Migrated to Next.js 16.4.6 App Router (`next build` prerenders 160 static pages), Tailwind v4 OKLCH tokens, CodeMirror 6, Lucide, and core libraries.
- [x] Built `src/tools/registry-meta.ts` (`TOOLS_META` + lightweight `TOOLS_NAV`), `src/tools/registry.ts`, `ToolShell`, lazy `CodeEditor`, `FileDrop`, `OutputPanel`, `OptionsPanel`, `ProblemsPanel`, `useWorkerTask`, `usePersistentState` (`IndexedDB` + `localStorage`).
- [x] Configured `NEXT_PUBLIC_SITE_URL` (`https://nexatools.site` default), `next.config.ts` (301 redirects for legacy root URLs, CSP headers), `sitemap.ts` (94 URLs), `robots.ts`, `manifest.webmanifest`, `llms.txt`, `icon.tsx` (`192x192` PNG), `apple-icon.tsx` (`180x180` PNG), and `opengraph-image.tsx` (`1200x630` PNG) + per-tool OG images.
- [x] Rebranded logo (`public/logo.svg`, `public/favicon.svg`, inline navbar SVG), metadata, JSON-LD, tool samples, and storage keys (`nexatools:*`, `nexatools-db`) to **NexaTools** (`nexatools.site`).

## Phase 2 & 4 (P0): Flagship Tools Rebuild — COMPLETE
- [x] Built and wired P0 tools (55 catalog entries in `TOOLS_META`) with unit test coverage (6 test files, 24 tests passing): Data (`json-formatter`, `json-validator`, `json-minifier`, `json-to-typescript`, `format-converter`, `sql-formatter`, `json-schema-builder`, `database-schema-designer`, `query-builder`), Web (`html-*`, `css-*`, `regex-tester`, `px-to-rem`, `markdown-*`, `svg-*`, generators), API/Security/Text (`api-playground`, `jwt-decoder`, `curl-to-code`, `cron-expression-generator`, `unix-timestamp-converter`, `graphql-formatter`, `openapi-viewer`, UUID/Password/Hash, Diff/Encoding/Timestamp), Design/AI/DevOps (`color-contrast-checker`, `qr-code-generator`, `image-compressor`, `token-counter`, `llm-cost-calculator`, `environment-variable-manager`).

## Phase 3: UI/UX Workspace, Command Palette, Smart Paste, Pipelines, PWA — COMPLETE
- [x] Collapsible sidebar + top bar + mobile bottom nav, lazy-loaded `CommandPalette` (`Cmd/Ctrl+K`), `ShortcutsModal` (`?`), Smart Paste detectors (`src/tools/detectors.ts`), `/pipelines`, `/settings`, `/guides` (10 guides), JSON-LD schemas (`SoftwareApplication`, `FAQPage`, `BreadcrumbList`, `TechArticle`), and `public/sw.js`.

## Phase 4 (P1 & P2): Missing Tools Catalog — IN PROGRESS
- [x] Authored `src/features/tools/data/DataP1Tools.tsx` and `src/features/tools/web/WebP1Tools.tsx` (ready to wire into catalog).
- [ ] Wire Data/Web P1 tools into catalog + implement remaining API/Security/Text, Android, iOS, Cross-Platform, AI/ML, Design, and DevOps P1/P2 tools with unit tests.

## Phase 5: Programmatic SEO Landing Pages — PENDING
- [ ] Generate curated high-intent landing routes from `TOOLS_META` combinations with unique copy, FAQs, and sitemap registration.

## Phase 6: Final QA (Playwright + axe + Lighthouse) — PENDING
- [ ] Run Playwright smoke + `@axe-core/playwright` accessibility checks and mobile Lighthouse audits on `/` and tool pages.
