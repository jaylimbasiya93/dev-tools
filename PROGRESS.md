# Velomint Overhaul Progress

## Phase 0: Audit & Inventory — COMPLETE
- [x] Inspected framework, router, bundler, state management, editor usage, and all 74 registered tools.
- [x] Audited `dist/` bundle sizes (`152.58 KB` gz initial JS) and raw HTML output across `/` and 5 tool routes (all serve identical SPA shell with `velomint.vercel.app` canonical and no `<h1>`).
- [x] Identified bugs/security gaps (broken UUID regenerate, GraphQL/Mock API render-time `JSON.parse` crashes, unsanitized Markdown/SVG `dangerouslySetInnerHTML`, modulo bias in password generator, fake testimonials in `HomePage.tsx`).
- [x] Produced [docs/TOOLS_INVENTORY.md](docs/TOOLS_INVENTORY.md) and [docs/GAP_ANALYSIS.md](docs/GAP_ANALYSIS.md).
- [x] Rendering strategy decision: Migrate from Vite SPA to **Next.js App Router (SSG)** with `generateStaticParams`, `generateMetadata`, `opengraph-image`, `sitemap.ts`, `robots.ts`, `not-found.tsx`, `NEXT_PUBLIC_SITE_URL`, and optional SSRF-protected `/api/proxy`.

## Phase 1: Architecture & Next.js SSG Migration — PENDING
- [ ] Install Next.js App Router, CodeMirror 6, Lucide, and core tool libraries.
- [ ] Build `src/tools/registry.ts`, `ToolShell`, `CodeEditor`, `FileDrop`, `OutputPanel`, `OptionsPanel`, `ProblemsPanel`, `useWorkerTask`, `usePersistentState`, and OKLCH design tokens.
- [ ] Verify built static HTML head tags across 6+ routes.

## Phase 2 & 4 (P0): Flagship Tools Rebuild — PENDING
## Phase 3: UI/UX Workspace, Command Palette, Smart Paste, Pipelines, PWA — PENDING
## Phase 4 (P1 & P2): Missing Tools Catalog — PENDING
## Phase 5: Programmatic SEO Landing Pages, Guides & Structured Data — PENDING
## Phase 6: Tests, Accessibility, Performance & Security Verification — PENDING
