'use client';

import { useEffect, useMemo, useState } from 'react';
import yaml from 'yaml';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

export function GraphqlTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'query GetUser($id: ID!) {\n  user(id: $id) {\n    id\n    name\n  }\n}',
  );
  const [query, setQuery] = useState(initialInput);
  const [variables, setVariables] = useState(meta?.samples[0]?.secondaryInput ?? '{\n  "id": "usr_1"\n}');
  const [mode, setMode] = useState<'format' | 'payload' | 'sdl-ts'>('format');
  const [formatted, setFormatted] = useState('');
  const [error, setError] = useState('');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  useEffect(() => {
    if (mode !== 'format') return;
    let cancelled = false;
    (async () => {
      try {
        const [prettier, graphqlPlugin] = await Promise.all([
          import('prettier/standalone'),
          import('prettier/plugins/graphql'),
        ]);
        const out = await prettier.format(query, {
          parser: 'graphql',
          plugins: [graphqlPlugin.default] as unknown as import('prettier').Plugin[],
        });
        if (!cancelled) {
          setFormatted(out);
          setError('');
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Invalid GraphQL');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [query, mode]);

  const payloadOut = useMemo(() => {
    try {
      const vars = variables.trim() ? JSON.parse(variables) : {};
      return { output: JSON.stringify({ query, variables: vars }, null, 2), err: '' };
    } catch (e) {
      return { output: '', err: `Variables JSON error: ${e instanceof Error ? e.message : 'Invalid JSON'}` };
    }
  }, [query, variables]);

  const sdlTs = useMemo(() => {
    if (mode !== 'sdl-ts') return '';
    const blocks: string[] = [];
    const typeRe = /type\s+(\w+)\s*\{([\s\S]*?)\}/g;
    let m: RegExpExecArray | null;
    while ((m = typeRe.exec(query)) !== null) {
      const fields = m[2]
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'))
        .map((l) => {
          const fm = l.match(/^(\w+)(?:\([^)]*\))?\s*:\s*([[\]\w!]+)/);
          if (!fm) return null;
          const req = fm[2].endsWith('!');
          const base = fm[2].replace(/[[\]!]/g, '');
          const isArr = fm[2].includes('[');
          const map: Record<string, string> = { ID: 'string', String: 'string', Int: 'number', Float: 'number', Boolean: 'boolean' };
          const tsType = (map[base] ?? base) + (isArr ? '[]' : '');
          return `  ${fm[1]}${req ? '' : '?'}: ${tsType};`;
        })
        .filter(Boolean);
      blocks.push(`export interface ${m[1]} {\n${fields.join('\n')}\n}`);
    }
    return blocks.join('\n\n') || '// Paste GraphQL SDL `type User { id: ID! name: String }`';
  }, [mode, query]);

  const activeErr = mode === 'payload' ? payloadOut.err : error;
  const activeOut = mode === 'payload' ? payloadOut.output : mode === 'sdl-ts' ? sdlTs : formatted;

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="GraphQL mode"
        value={mode}
        onChange={setMode}
        tabs={[
          { id: 'format', label: 'Format Query / SDL' },
          { id: 'payload', label: 'Request Payload' },
          { id: 'sdl-ts', label: 'SDL → TypeScript' },
        ]}
      />
      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={query}
        onInputChange={setQuery}
        output={activeOut}
        problems={activeErr ? [{ line: 1, col: 1, severity: 'error', message: activeErr }] : []}
        stats={computeTextStats(activeOut, null, !activeErr)}
        inputPane={
          <div className="space-y-3">
            <CodeEditor value={query} onChange={setQuery} language="plain" minHeight={220} ariaLabel="GraphQL query or SDL" />
            {mode === 'payload' && (
              <div className="space-y-1">
                <span className="text-xs font-medium text-secondary block">Variables JSON</span>
                <CodeEditor value={variables} onChange={setVariables} language="json" minHeight={120} ariaLabel="GraphQL variables" />
              </div>
            )}
          </div>
        }
        outputPane={
          <OutputPanel
            value={activeOut}
            language={mode === 'payload' ? 'json' : mode === 'sdl-ts' ? 'typescript' : 'plain'}
            filename={mode === 'sdl-ts' ? 'graphql-types.ts' : 'query.graphql'}
            minHeight={320}
          />
        }
      />
    </div>
  );
}

export function OpenApiViewerTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? '{}');
  const [specText, setSpecText] = useState(initialInput);
  const [filter, setFilter] = useState('');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const parsed = useMemo(() => {
    try {
      const obj = specText.trim().startsWith('{') ? JSON.parse(specText) : yaml.parse(specText);
      const info = obj?.info ?? {};
      const baseUrl = obj?.servers?.[0]?.url ?? 'https://api.example.com';
      const paths = obj?.paths ?? {};
      const endpoints: { method: string; path: string; summary: string; curl: string }[] = [];
      for (const [p, methods] of Object.entries(
        paths as Record<string, Record<string, { summary?: string; operationId?: string }>>,
      )) {
        if (!methods || typeof methods !== 'object') continue;
        for (const [m, op] of Object.entries(methods)) {
          if (!['get', 'post', 'put', 'patch', 'delete'].includes(m.toLowerCase())) continue;
          endpoints.push({
            method: m.toUpperCase(),
            path: p,
            summary: op?.summary || op?.operationId || '',
            curl: `curl -X ${m.toUpperCase()} "${baseUrl}${p}"`,
          });
        }
      }
      return { title: info.title || 'OpenAPI Spec', version: info.version || '', endpoints, error: '' };
    } catch (e) {
      return { title: '', version: '', endpoints: [], error: e instanceof Error ? e.message : 'Invalid OpenAPI spec' };
    }
  }, [specText]);

  const filtered = parsed.endpoints.filter(
    (e) => e.path.toLowerCase().includes(filter.toLowerCase()) || e.summary.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={specText}
      onInputChange={setSpecText}
      output={JSON.stringify(parsed.endpoints, null, 2)}
      problems={parsed.error ? [{ line: 1, col: 1, severity: 'error', message: parsed.error }] : []}
      stats={computeTextStats(specText, null, !parsed.error)}
      inputPane={
        <div className="space-y-2">
          <span className="text-xs font-medium text-secondary block">OpenAPI 3.x (JSON or YAML)</span>
          <CodeEditor value={specText} onChange={setSpecText} language="yaml" minHeight={340} ariaLabel="OpenAPI spec" />
        </div>
      }
      outputPane={
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-foreground">{parsed.title} {parsed.version && `v${parsed.version}`}</span>
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter endpoints..." className="input-field w-44 py-1 text-xs min-h-[30px]" />
          </div>
          <div className="space-y-2 max-h-[340px] overflow-auto">
            {filtered.map((ep, i) => (
              <div key={i} className="surface-card p-3 space-y-1.5">
                <div className="flex items-center gap-2 font-mono">
                  <span className="badge badge-accent">{ep.method}</span>
                  <span className="text-foreground font-semibold">{ep.path}</span>
                </div>
                {ep.summary && <p className="text-muted">{ep.summary}</p>}
                <pre className="text-[11px] font-mono bg-[var(--surface-0)] p-2 rounded border border-[var(--border-subtle)] overflow-x-auto">{ep.curl}</pre>
              </div>
            ))}
          </div>
        </div>
      }
    />
  );
}
