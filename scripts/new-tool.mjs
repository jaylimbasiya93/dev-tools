#!/usr/bin/env node
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
  console.error('Usage: npm run new:tool <kebab-case-slug>');
  process.exit(1);
}

const pascal = slug
  .split('-')
  .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
  .join('');

const dir = join(process.cwd(), 'src/features/tools/custom');
mkdirSync(dir, { recursive: true });

const componentPath = join(dir, `${pascal}Tool.tsx`);
const testPath = join(dir, `${pascal}Tool.test.ts`);

if (existsSync(componentPath)) {
  console.error(`File already exists: ${componentPath}`);
  process.exit(1);
}

writeFileSync(
  componentPath,
  `'use client';

import { useMemo, useState } from 'react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

export function transform${pascal}(input: string): string {
  return input;
}

export default function ${pascal}Tool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? '');
  const [input, setInput] = useState(initialInput);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});
  const output = useMemo(() => transform${pascal}(input), [input]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={input}
      onInputChange={setInput}
      output={output}
      stats={computeTextStats(output, null, true)}
      inputPane={<CodeEditor value={input} onChange={setInput} minHeight={320} ariaLabel="${pascal} input" />}
      outputPane={<OutputPanel value={output} minHeight={320} />}
    />
  );
}
`,
);

writeFileSync(
  testPath,
  `import { describe, expect, it } from 'vitest';
import { transform${pascal} } from './${pascal}Tool';

describe('${pascal}Tool', () => {
  it('processes sample input', () => {
    expect(transform${pascal}('hello')).toBe('hello');
  });
});
`,
);

console.log(`Created ${componentPath} and ${testPath}`);
console.log('Next steps:');
console.log('1. Add metadata + SEO entry to src/tools/catalog/');
console.log('2. Register lazy loader in src/tools/registry.ts');
console.log('3. Run npm test && npm run typecheck && npm run build');
