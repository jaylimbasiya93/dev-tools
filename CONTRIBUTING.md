# Contributing to Velomint

## Adding a New Tool in 15 Minutes

1. **Scaffold files:**
   ```bash
   npm run new:tool my-tool-slug
   ```
   This creates `src/features/tools/custom/MyToolSlugTool.tsx` and a Vitest unit test file.

2. **Add metadata & SEO entry:**
   Add a `ToolIndexEntry` in `src/tools/catalog/*.ts` (re-exported by `src/tools/registry-meta.ts`) with:
   - `id`, `slug`, `name`, `shortDescription`, `category`, `platforms`, `keywords`
   - `uses_network` (`false` unless outbound HTTP/WS/DNS requests are required)
   - `sensitive` (`true` for tokens, passwords, keys, `.env`)
   - `seo` (`title` ≤ 48 chars before `| Velomint`, `description` ≤ 155 chars, `h1`, `intro`, `how`, `features`, `example`, `faq`)
   - `samples` (2+ realistic samples) and `related` tool slugs

3. **Register lazy loader:**
   Add the dynamic `import()` entry in `LOADER_MAP` in `src/tools/registry.ts`. Never statically import heavy dependencies at the top level of shared modules.

4. **Meet the Advanced Baseline:**
   - Wrap the workspace in `ToolShell` + `CodeEditor` + `OutputPanel`
   - Support file drop (`FileDrop`), live 200ms debounce, clear diagnostics (`ProblemsPanel`), stats, shareable options hash, local history, and mobile segmented tabs
   - Heavy inputs (>150 KB) should offload to a Web Worker via `useWorkerTask`

5. **Verify:**
   ```bash
   npm test
   npm run typecheck
   npm run lint
   npm run build
   ```
