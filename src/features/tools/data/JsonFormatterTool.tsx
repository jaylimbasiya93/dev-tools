'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Copy, Search, Sparkles, Table2, GitFork, Code2, ShieldCheck } from 'lucide-react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import {
  generateJsonSchemaFromSample,
  processJson,
  queryJsonPath,
  validateJsonWithSchema,
  type JsonMode,
  type JsonParserMode,
  type JsonProcessResult,
  type JsonToolOptions,
} from './jsonEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor, type CodeEditorHandle } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';
import { useWorkerTask } from '@/hooks/useWorkerTask';
import { copyToClipboard } from '@/lib/clipboard';
import { downloadText } from '@/lib/download';
import Papa from 'papaparse';

const DEFAULT_OPTS: JsonToolOptions = {
  mode: 'format',
  parser: 'json',
  indent: '2',
  sortOrder: 'none',
  sortCaseSensitive: false,
  trailingNewline: false,
  escapeUnicode: false,
  compactShortArrays: false,
};

const OPTION_FIELDS = [
  {
    key: 'parser',
    label: 'Parser dialect',
    type: 'select' as const,
    defaultValue: 'json',
    options: [
      { label: 'Strict JSON (RFC 8259)', value: 'json' },
      { label: 'JSONC (comments & trailing commas)', value: 'jsonc' },
      { label: 'JSON5', value: 'json5' },
      { label: 'NDJSON / JSON Lines', value: 'ndjson' },
    ],
  },
  {
    key: 'indent',
    label: 'Indentation',
    type: 'radio' as const,
    defaultValue: '2',
    options: [
      { label: '2 spaces', value: '2' },
      { label: '3 spaces', value: '3' },
      { label: '4 spaces', value: '4' },
      { label: 'Tab', value: 'tab' },
    ],
  },
  {
    key: 'sortOrder',
    label: 'Sort keys',
    type: 'select' as const,
    defaultValue: 'none',
    options: [
      { label: 'Preserve key order', value: 'none' },
      { label: 'Ascending (A–Z)', value: 'asc' },
      { label: 'Descending (Z–A)', value: 'desc' },
    ],
  },
  { key: 'sortCaseSensitive', label: 'Case-sensitive key sort', type: 'boolean' as const, defaultValue: false },
  { key: 'compactShortArrays', label: 'Compact short arrays', type: 'boolean' as const, defaultValue: false },
  { key: 'escapeUnicode', label: 'Escape non-ASCII (\\uXXXX)', type: 'boolean' as const, defaultValue: false },
  { key: 'trailingNewline', label: 'Trailing newline', type: 'boolean' as const, defaultValue: false },
];

function JsonTreeNode({
  name,
  value,
  path,
  depth,
  maxExpandDepth,
}: {
  name: string | number;
  value: unknown;
  path: string;
  depth: number;
  maxExpandDepth: number;
}) {
  const [overrideOpen, setOverrideOpen] = useState<{ max: number; value: boolean } | null>(null);
  const isObj = value !== null && typeof value === 'object';
  const isArr = Array.isArray(value);
  const open = overrideOpen?.max === maxExpandDepth ? overrideOpen.value : depth < maxExpandDepth;
  const setOpen = (next: boolean) => setOverrideOpen({ max: maxExpandDepth, value: next });

  if (!isObj) {
    const typeColor =
      typeof value === 'string'
        ? 'text-[var(--success)]'
        : typeof value === 'number'
          ? 'text-[var(--info)]'
          : typeof value === 'boolean'
            ? 'text-[var(--warning)]'
            : 'text-muted';
    return (
      <div className="flex items-center justify-between gap-2 py-0.5 pl-5 pr-2 hover:bg-[var(--surface-2)]/60 rounded text-xs font-mono group">
        <div className="truncate">
          <span className="text-secondary">{String(name)}</span>
          <span className="text-muted">: </span>
          <span className={typeColor}>{JSON.stringify(value)}</span>
        </div>
        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void copyToClipboard(path, `Copied ${path}`)}
            className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-secondary hover:text-foreground cursor-pointer"
          >
            Path
          </button>
          <button
            type="button"
            onClick={() => void copyToClipboard(typeof value === 'string' ? value : JSON.stringify(value), 'Copied value')}
            className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-secondary hover:text-foreground cursor-pointer"
          >
            Val
          </button>
        </div>
      </div>
    );
  }

  const entries = isArr
    ? (value as unknown[]).map((v, i) => [i, v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="text-xs font-mono">
      <div className="flex items-center justify-between gap-2 py-0.5 px-1 hover:bg-[var(--surface-2)]/60 rounded group">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1 text-left cursor-pointer"
        >
          {open ? <ChevronDown className="w-3.5 h-3.5 text-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-muted" />}
          <span className="text-foreground font-medium">{String(name)}</span>
          <span className="text-muted text-[11px]">
            {isArr ? `[${entries.length}]` : `{${entries.length}}`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => void copyToClipboard(path, `Copied ${path}`)}
          className="opacity-0 group-hover:opacity-100 text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-3)] text-secondary hover:text-foreground cursor-pointer"
        >
          <Copy className="w-3 h-3 inline mr-0.5" />
          Path
        </button>
      </div>
      {open && (
        <div className="ml-3 pl-2 border-l border-[var(--border-subtle)]">
          {entries.slice(0, 300).map(([k, v]) => {
            const childPath = isArr
              ? `${path}[${k}]`
              : /^[a-zA-Z_$][\w$]*$/.test(String(k))
                ? `${path}.${k}`
                : `${path}[${JSON.stringify(k)}]`;
            return (
              <JsonTreeNode
                key={String(k)}
                name={k}
                value={v}
                path={childPath}
                depth={depth + 1}
                maxExpandDepth={maxExpandDepth}
              />
            );
          })}
          {entries.length > 300 && (
            <p className="text-[11px] text-muted pl-5 py-1">
              … {entries.length - 300} more items (use JSONPath search to inspect)
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function JsonFormatterTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? '{\n  "service": "nexatools",\n  "ok": true\n}',
  );
  const [input, setInput] = useState(initialInput);
  const [autoRun, setAutoRun] = useState(true);
  const [view, setView] = useState<'code' | 'tree' | 'table' | 'schema'>('code');
  const [treeDepth, setTreeDepth] = useState(2);
  const [jsonPathExpr, setJsonPathExpr] = useState('');
  const [schemaInput, setSchemaInput] = useState('{\n  "$schema": "https://json-schema.org/draft/2020-12/schema",\n  "type": "object"\n}');
  const [tableSortKey, setTableSortKey] = useState<string | null>(null);
  const [tableSortAsc, setTableSortAsc] = useState(true);

  const editorRef = useRef<CodeEditorHandle | null>(null);

  const resolvedDefaults = useMemo<JsonToolOptions>(
    () => ({
      ...DEFAULT_OPTS,
      mode: (initialMode as JsonMode) || 'format',
    }),
    [initialMode],
  );

  const { options, setOptions, resetOptions } = usePersistentOptions<JsonToolOptions & Record<string, unknown>>(
    toolId,
    resolvedDefaults as JsonToolOptions & Record<string, unknown>,
  );

  const [result, setResult] = useState<JsonProcessResult>(() => processJson(input, options));
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const createJsonWorker = useCallback(
    () => new Worker(new URL('@/workers/json.worker.ts', import.meta.url)),
    [],
  );

  const workerTask = useWorkerTask<{ input: string; options: JsonToolOptions }, JsonProcessResult>({
    createWorker: createJsonWorker,
    fallback: (payload) => processJson(payload.input, payload.options),
  });

  const execute = useCallback(
    async (text: string, opts: JsonToolOptions) => {
      const start = performance.now();
      if (text.length > 150_000) {
        const res = await workerTask.run({ input: text, options: opts });
        if (res) {
          setResult(res);
          setDurationMs(workerTask.durationMs);
        }
      } else {
        const res = processJson(text, opts);
        setResult(res);
        setDurationMs(Math.round((performance.now() - start) * 100) / 100);
      }
    },
    [workerTask],
  );

  // Live debounce (200ms)
  useEffect(() => {
    if (!autoRun) return;
    const t = setTimeout(() => {
      void execute(input, options);
    }, 200);
    return () => clearTimeout(t);
  }, [input, options, autoRun, execute]);

  const handleAutoFix = () => {
    const fixed = processJson(input, { ...options, mode: 'repair' });
    if (fixed.valid && fixed.output) {
      setInput(fixed.output);
      setResult(fixed);
    }
  };

  const jsonPathQuery = useMemo(() => {
    if (!jsonPathExpr.trim() || result.parsed === undefined) return null;
    return queryJsonPath(result.parsed, jsonPathExpr);
  }, [jsonPathExpr, result.parsed]);

  const schemaCheck = useMemo(() => {
    if (view !== 'schema' || result.parsed === undefined) return null;
    return validateJsonWithSchema(result.parsed, schemaInput);
  }, [view, result.parsed, schemaInput]);

  // Table rows if parsed is an array of objects (or contains one)
  const tableData = useMemo(() => {
    const src = Array.isArray(result.parsed) ? result.parsed : null;
    if (!src || src.length === 0 || !src.every((r) => r && typeof r === 'object' && !Array.isArray(r))) {
      return null;
    }
    const rows = src as Record<string, unknown>[];
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    const sorted = tableSortKey
      ? [...rows].sort((a, b) => {
          const av = String(a[tableSortKey] ?? '');
          const bv = String(b[tableSortKey] ?? '');
          return tableSortAsc ? av.localeCompare(bv, undefined, { numeric: true }) : bv.localeCompare(av, undefined, { numeric: true });
        })
      : rows;
    return { cols, rows: sorted };
  }, [result.parsed, tableSortKey, tableSortAsc]);

  const problems: ToolProblem[] = result.problems;
  const stats = computeTextStats(
    result.output || input,
    durationMs,
    result.valid,
    options.mode === 'minify' ? input : undefined,
  );

  const relatedTargets = (meta?.related ?? [])
    .map((s) => getToolMeta(s))
    .filter(Boolean)
    .map((m) => ({ slug: m!.slug, name: m!.name }));

  const modeTabs = (
    <div className="flex flex-wrap items-center gap-2">
      <Tabs
        ariaLabel="JSON operation mode"
        value={options.mode}
        onChange={(mode) => setOptions((o) => ({ ...o, mode }))}
        tabs={[
          { id: 'format', label: 'Format' },
          { id: 'minify', label: 'Minify' },
          { id: 'validate', label: 'Validate' },
          { id: 'sort', label: 'Sort Keys' },
          { id: 'repair', label: 'Auto-fix' },
          { id: 'escape', label: 'Escape' },
          { id: 'stringify', label: 'Unescape' },
        ]}
      />
      <select
        aria-label="JSON parser dialect"
        value={options.parser}
        onChange={(e) => setOptions((o) => ({ ...o, parser: e.target.value as JsonParserMode }))}
        className="btn-secondary text-xs py-1 min-h-[32px]"
      >
        <option value="json">JSON</option>
        <option value="jsonc">JSONC</option>
        <option value="json5">JSON5</option>
        <option value="ndjson">NDJSON</option>
      </select>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {modeTabs}
        <Tabs
          ariaLabel="JSON view mode"
          value={view}
          onChange={setView}
          tabs={[
            { id: 'code', label: 'Code' },
            { id: 'tree', label: 'Tree' },
            { id: 'table', label: 'Table' },
            { id: 'schema', label: 'Schema & Stats' },
          ]}
        />
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        optionFields={OPTION_FIELDS}
        options={options}
        onOptionsChange={(next) => setOptions(next)}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={result.output}
        mode={options.mode}
        autoRun={autoRun}
        onAutoRunChange={setAutoRun}
        onRun={() => void execute(input, options)}
        onFormat={() => void execute(input, { ...options, mode: 'format' })}
        onAutoFix={problems.some((p) => p.severity === 'error') ? handleAutoFix : undefined}
        autoFixLabel="Auto-fix JSON"
        problems={problems}
        onJumpToProblem={(line, col) => editorRef.current?.jumpTo(line, col)}
        stats={stats}
        running={workerTask.status === 'running'}
        progress={workerTask.progress}
        onCancelWorker={workerTask.cancel}
        acceptFile=".json,.jsonc,.json5,.ndjson,.jsonl,.txt"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-secondary">Input ({options.parser.toUpperCase()})</span>
                <span className="font-mono text-[11px] text-muted">
                  Depth {result.stats.depth} · {result.stats.keys} keys
                </span>
              </div>
              <CodeEditor
                ref={editorRef}
                value={input}
                onChange={setInput}
                language="json"
                problems={problems}
                ariaLabel="JSON input"
                placeholder="Paste JSON, JSONC, JSON5, or NDJSON..."
                minHeight={360}
              />
            </div>
          </FileDrop>
        }
        outputPane={
          <div className="space-y-2">
            {/* JSONPath filter bar */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden />
                <input
                  value={jsonPathExpr}
                  onChange={(e) => setJsonPathExpr(e.target.value)}
                  placeholder="JSONPath or jq query (e.g. $.data.users[*].name or .data.users[0])"
                  aria-label="JSONPath query"
                  className="input-field pl-8 py-1 text-xs min-h-[32px] font-mono"
                />
              </div>
              {jsonPathExpr && (
                <button type="button" onClick={() => setJsonPathExpr('')} className="btn-ghost text-xs">
                  Clear
                </button>
              )}
            </div>

            {jsonPathQuery && (
              <div className="rounded-[var(--radius-sm)] border border-[var(--accent-border)] bg-[var(--accent-subtle)] p-2.5 text-xs font-mono max-h-40 overflow-auto">
                {jsonPathQuery.error ? (
                  <p className="text-[var(--danger)]">{jsonPathQuery.error}</p>
                ) : (
                  <>
                    <p className="text-accent mb-1">
                      Query matches ({jsonPathQuery.results.length}):
                    </p>
                    <pre className="text-foreground whitespace-pre-wrap">
                      {JSON.stringify(jsonPathQuery.results, null, 2)}
                    </pre>
                  </>
                )}
              </div>
            )}

            {view === 'code' && (
              <OutputPanel
                value={result.output}
                language="json"
                filename={options.mode === 'minify' ? 'output.min.json' : 'formatted.json'}
                mime="application/json"
                relatedTargets={relatedTargets}
                minHeight={320}
              />
            )}

            {view === 'tree' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-secondary">
                    <GitFork className="w-3.5 h-3.5" aria-hidden />
                    Tree Inspector
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 4, 99].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setTreeDepth(d)}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono cursor-pointer ${
                          treeDepth === d ? 'bg-[var(--surface-3)] text-foreground' : 'text-muted hover:text-foreground'
                        }`}
                      >
                        {d === 99 ? 'All' : `L${d}`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-2 max-h-[420px] overflow-auto">
                  {result.parsed !== undefined ? (
                    <JsonTreeNode
                      name="root"
                      value={result.parsed}
                      path="$"
                      depth={0}
                      maxExpandDepth={treeDepth}
                    />
                  ) : (
                    <p className="text-xs text-muted p-4 text-center">Fix JSON syntax to inspect tree.</p>
                  )}
                </div>
              </div>
            )}

            {view === 'table' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-secondary">
                    <Table2 className="w-3.5 h-3.5" aria-hidden />
                    Array Table View
                  </span>
                  {tableData && (
                    <button
                      type="button"
                      onClick={() => downloadText(Papa.unparse(tableData.rows), 'table.csv', 'text/csv')}
                      className="btn-secondary text-xs py-1 min-h-[28px]"
                    >
                      Export CSV
                    </button>
                  )}
                </div>
                {tableData ? (
                  <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] max-h-[400px] overflow-auto">
                    <table className="w-full text-xs font-mono border-collapse">
                      <thead className="sticky top-0 bg-[var(--surface-2)] border-b border-[var(--border-default)]">
                        <tr>
                          {tableData.cols.map((col) => (
                            <th key={col} className="text-left px-3 py-2 font-semibold text-foreground">
                              <button
                                type="button"
                                onClick={() => {
                                  if (tableSortKey === col) setTableSortAsc((a) => !a);
                                  else {
                                    setTableSortKey(col);
                                    setTableSortAsc(true);
                                  }
                                }}
                                className="hover:text-accent cursor-pointer"
                              >
                                {col} {tableSortKey === col ? (tableSortAsc ? '↑' : '↓') : ''}
                              </button>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {tableData.rows.slice(0, 250).map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[var(--surface-1)]">
                            {tableData.cols.map((col) => (
                              <td key={col} className="px-3 py-1.5 text-secondary max-w-[220px] truncate">
                                {typeof row[col] === 'object' && row[col] !== null
                                  ? JSON.stringify(row[col])
                                  : String(row[col] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-default)] p-6 text-center text-xs text-muted">
                    Table view activates when the root JSON value is an array of objects.
                  </div>
                )}
              </div>
            )}

            {view === 'schema' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="surface-card p-2.5">
                    <p className="text-muted">Depth</p>
                    <p className="text-base font-mono font-semibold tabular-nums">{result.stats.depth}</p>
                  </div>
                  <div className="surface-card p-2.5">
                    <p className="text-muted">Keys</p>
                    <p className="text-base font-mono font-semibold tabular-nums">{result.stats.keys}</p>
                  </div>
                  <div className="surface-card p-2.5">
                    <p className="text-muted">Objects</p>
                    <p className="text-base font-mono font-semibold tabular-nums">{result.stats.objects}</p>
                  </div>
                  <div className="surface-card p-2.5">
                    <p className="text-muted">Arrays</p>
                    <p className="text-base font-mono font-semibold tabular-nums">{result.stats.arrays}</p>
                  </div>
                </div>

                {result.stats.largestKeys.length > 0 && (
                  <div className="surface-card p-3 space-y-1">
                    <p className="font-semibold text-foreground">Largest top-level keys</p>
                    <div className="flex flex-wrap gap-2 font-mono">
                      {result.stats.largestKeys.map((k) => (
                        <span key={k.key} className="badge">
                          {k.key}: {k.bytes} B
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-accent" aria-hidden />
                      JSON Schema Validator (AJV)
                    </span>
                    <button
                      type="button"
                      disabled={result.parsed === undefined}
                      onClick={() => {
                        if (result.parsed !== undefined) {
                          setSchemaInput(JSON.stringify(generateJsonSchemaFromSample(result.parsed), null, 2));
                        }
                      }}
                      className="btn-secondary text-xs py-1 min-h-[28px]"
                    >
                      <Sparkles className="w-3 h-3" aria-hidden />
                      Generate schema from sample
                    </button>
                  </div>
                  <CodeEditor
                    value={schemaInput}
                    onChange={setSchemaInput}
                    language="json"
                    minHeight={150}
                    maxHeight={220}
                    ariaLabel="JSON Schema"
                  />
                  {schemaCheck && (
                    <div
                      className={`rounded-[var(--radius-sm)] border p-2.5 font-mono ${
                        schemaCheck.valid
                          ? 'border-[var(--accent-border)] bg-[var(--accent-subtle)] text-[var(--success)]'
                          : 'border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]'
                      }`}
                    >
                      {schemaCheck.valid ? (
                        <p className="flex items-center gap-1.5">
                          <Code2 className="w-3.5 h-3.5" /> Payload matches JSON Schema.
                        </p>
                      ) : (
                        <ul className="space-y-1">
                          {schemaCheck.errors.map((err, idx) => (
                            <li key={idx}>• {err}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}
