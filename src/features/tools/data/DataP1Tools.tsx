'use client';

import { useMemo, useState } from 'react';
import yaml from 'yaml';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import Papa from 'papaparse';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

// 1. JSON DIFF + RFC 6902 JSON PATCH
interface PatchOp {
  op: 'add' | 'remove' | 'replace';
  path: string;
  value?: unknown;
}

export function computeJsonPatch(a: unknown, b: unknown, basePath = '', ignorePaths: string[] = []): PatchOp[] {
  const ops: PatchOp[] = [];
  if (ignorePaths.some((p) => p && (basePath === p || basePath.startsWith(`${p}/`)))) return ops;

  if (a === b) return ops;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) {
    ops.push({ op: 'replace', path: basePath || '/', value: b });
    return ops;
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    const max = Math.max(a.length, b.length);
    for (let i = 0; i < max; i++) {
      const p = `${basePath}/${i}`;
      if (i >= a.length) ops.push({ op: 'add', path: p, value: b[i] });
      else if (i >= b.length) ops.push({ op: 'remove', path: p });
      else ops.push(...computeJsonPatch(a[i], b[i], p, ignorePaths));
    }
    return ops;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(objA), ...Object.keys(objB)]);
  for (const k of [...keys].sort()) {
    const esc = k.replace(/~/g, '~0').replace(/\//g, '~1');
    const p = `${basePath}/${esc}`;
    if (!(k in objB)) ops.push({ op: 'remove', path: p });
    else if (!(k in objA)) ops.push({ op: 'add', path: p, value: objB[k] });
    else ops.push(...computeJsonPatch(objA[k], objB[k], p, ignorePaths));
  }
  return ops;
}

export function JsonDiffTool({ toolId, slug }: ToolComponentProps) {
  const [left, setLeft] = useState('{\n  "name": "nexatools",\n  "version": 1,\n  "features": ["json", "jwt"],\n  "updatedAt": "2026-01-01"\n}');
  const [right, setRight] = useState('{\n  "version": 2,\n  "name": "nexatools",\n  "features": ["json", "jwt", "ai"],\n  "updatedAt": "2026-11-29"\n}');
  const [ignorePaths, setIgnorePaths] = useState('/updatedAt');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const result = useMemo(() => {
    try {
      const a = JSON.parse(left);
      const b = JSON.parse(right);
      const ignores = ignorePaths.split(',').map((s) => s.trim()).filter(Boolean);
      const patch = computeJsonPatch(a, b, '', ignores);
      return { patch, out: JSON.stringify(patch, null, 2), error: '' };
    } catch (e) {
      return { patch: [], out: '', error: e instanceof Error ? e.message : 'Invalid JSON' };
    }
  }, [left, right, ignorePaths]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={left}
      onInputChange={setLeft}
      secondaryInput={right}
      onSecondaryInputChange={setRight}
      output={result.out}
      problems={result.error ? [{ line: 1, col: 1, severity: 'error', message: result.error }] : []}
      stats={computeTextStats(result.out, null, !result.error)}
      singlePane={
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-secondary">Ignore JSON Pointer paths (comma-separated)</span>
            <input value={ignorePaths} onChange={(e) => setIgnorePaths(e.target.value)} placeholder="/updatedAt, /meta" className="input-field py-1.5 font-mono text-xs" />
          </label>
          <div className="grid lg:grid-cols-2 gap-3">
            <CodeEditor value={left} onChange={setLeft} language="json" minHeight={220} ariaLabel="Original JSON" />
            <CodeEditor value={right} onChange={setRight} language="json" minHeight={220} ariaLabel="Modified JSON" />
          </div>
          <OutputPanel value={result.out} language="json" filename="patch.json" label={`RFC 6902 JSON Patch (${result.patch.length} operations)`} minHeight={180} />
        </div>
      }
      inputPane={<div />}
    />
  );
}

// 2. YAML TOOL
export function YamlTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: nexatools-config\ndata:\n  LOG_LEVEL: info\n  PORT: "3000"',
  );
  const [input, setInput] = useState(initialInput);
  const [mode, setMode] = useState<'format' | 'to-json' | 'to-env'>('format');
  const [indent, setIndent] = useState(2);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const result = useMemo(() => {
    const problems: ToolProblem[] = [];
    if (!input.trim()) return { output: '', problems };
    if (input.includes('\t')) {
      const tabLine = input.split(/\r?\n/).findIndex((l) => l.includes('\t')) + 1;
      problems.push({ line: tabLine, col: 1, severity: 'error', rule: 'yaml-no-tabs', message: 'YAML prohibits tab characters for indentation. Replace tabs with spaces.' });
    }
    try {
      const docs = yaml.parseAllDocuments(input);
      for (const doc of docs) {
        for (const err of doc.errors) {
          problems.push({ line: err.linePos?.[0]?.line ?? 1, col: err.linePos?.[0]?.col ?? 1, severity: 'error', message: err.message });
        }
        for (const warn of doc.warnings) {
          problems.push({ line: warn.linePos?.[0]?.line ?? 1, col: warn.linePos?.[0]?.col ?? 1, severity: 'warning', message: warn.message });
        }
      }
      if (problems.some((p) => p.severity === 'error')) return { output: '', problems };
      if (mode === 'to-json') {
        const js = docs.length > 1 ? docs.map((d) => d.toJS()) : docs[0]?.toJS();
        return { output: JSON.stringify(js, null, indent), problems };
      }
      if (mode === 'to-env') {
        const obj = (docs[0]?.toJS() ?? {}) as Record<string, unknown>;
        const lines: string[] = [];
        const walk = (node: unknown, prefix: string) => {
          if (node && typeof node === 'object' && !Array.isArray(node)) {
            for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
              walk(v, prefix ? `${prefix}_${k.toUpperCase()}` : k.toUpperCase());
            }
          } else {
            lines.push(`${prefix}=${String(node ?? '')}`);
          }
        };
        walk(obj, '');
        return { output: lines.join('\n'), problems };
      }
      const formatted = docs.map((d) => yaml.stringify(d, { indent })).join('---\n');
      return { output: formatted, problems };
    } catch (e) {
      return { output: '', problems: [{ line: 1, col: 1, severity: 'error' as const, message: e instanceof Error ? e.message : 'YAML parse error' }] };
    }
  }, [input, mode, indent]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          ariaLabel="YAML mode"
          value={mode}
          onChange={setMode}
          tabs={[
            { id: 'format', label: 'Format & Lint' },
            { id: 'to-json', label: 'YAML → JSON' },
            { id: 'to-env', label: 'YAML → .env' },
          ]}
        />
        <select aria-label="YAML indent" value={indent} onChange={(e) => setIndent(+e.target.value)} className="btn-secondary text-xs min-h-[32px]">
          <option value={2}>2 spaces</option>
          <option value={4}>4 spaces</option>
        </select>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={result.output}
        problems={result.problems}
        stats={computeTextStats(result.output, null, !result.problems.some((p) => p.severity === 'error'))}
        inputPane={<FileDrop onTextLoaded={setInput}><CodeEditor value={input} onChange={setInput} language="yaml" problems={result.problems} minHeight={340} ariaLabel="YAML input" /></FileDrop>}
        outputPane={<OutputPanel value={result.output} language={mode === 'to-json' ? 'json' : mode === 'to-env' ? 'plain' : 'yaml'} filename={mode === 'to-json' ? 'output.json' : mode === 'to-env' ? '.env' : 'formatted.yaml'} minHeight={340} />}
      />
    </div>
  );
}

// 3. XML TOOL
export function XmlTool({ toolId, slug }: ToolComponentProps) {
  const [input, setInput] = useState('<?xml version="1.0" encoding="UTF-8"?>\n<catalog>\n  <book id="1"><title>Designing Data</title><price>42</price></book>\n</catalog>');
  const [mode, setMode] = useState<'format' | 'minify' | 'to-json'>('format');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const result = useMemo(() => {
    if (!input.trim()) return { output: '', error: '' };
    try {
      const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
      const parsed = parser.parse(input);
      if (mode === 'to-json') return { output: JSON.stringify(parsed, null, 2), error: '' };
      const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        format: mode === 'format',
        indentBy: '  ',
      });
      return { output: builder.build(parsed), error: '' };
    } catch (e) {
      return { output: '', error: e instanceof Error ? e.message : 'Invalid XML' };
    }
  }, [input, mode]);

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="XML mode"
        value={mode}
        onChange={setMode}
        tabs={[
          { id: 'format', label: 'Format' },
          { id: 'minify', label: 'Minify' },
          { id: 'to-json', label: 'XML → JSON' },
        ]}
      />
      <ToolShell
        toolId={toolId}
        slug={slug}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={result.output}
        problems={result.error ? [{ line: 1, col: 1, severity: 'error', message: result.error }] : []}
        stats={computeTextStats(result.output, null, !result.error)}
        inputPane={<FileDrop onTextLoaded={setInput}><CodeEditor value={input} onChange={setInput} language="xml" minHeight={340} ariaLabel="XML input" /></FileDrop>}
        outputPane={<OutputPanel value={result.output} language={mode === 'to-json' ? 'json' : 'xml'} filename={mode === 'to-json' ? 'output.json' : 'output.xml'} minHeight={340} />}
      />
    </div>
  );
}

// 4. CSV TOOL (Viewer + Sort/Filter + Export JSON / SQL INSERT / Markdown Table / HTML Table)
export function CsvTool({ toolId, slug }: ToolComponentProps) {
  const [input, setInput] = useState('id,name,role,score\n1,Ada Lovelace,architect,98\n2,Grace Hopper,compiler,99\n3,Alan Turing,crypto,97');
  const [search, setSearch] = useState('');
  const [exportFmt, setExportFmt] = useState<'table' | 'json' | 'markdown' | 'sql' | 'html'>('table');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const parsed = useMemo(() => {
    const res = Papa.parse<Record<string, unknown>>(input, { header: true, dynamicTyping: true, skipEmptyLines: true });
    const cols = res.meta.fields ?? [];
    const rows = res.data.filter((row) =>
      !search.trim() || Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(search.toLowerCase())),
    );
    return { cols, rows, error: res.errors[0]?.message ?? '' };
  }, [input, search]);

  const exportText = useMemo(() => {
    if (exportFmt === 'json') return JSON.stringify(parsed.rows, null, 2);
    if (exportFmt === 'markdown') {
      if (!parsed.cols.length) return '';
      const head = `| ${parsed.cols.join(' | ')} |`;
      const sep = `| ${parsed.cols.map(() => '---').join(' | ')} |`;
      const body = parsed.rows.map((r) => `| ${parsed.cols.map((c) => String(r[c] ?? '')).join(' | ')} |`);
      return [head, sep, ...body].join('\n');
    }
    if (exportFmt === 'sql') {
      return parsed.rows
        .map((r) => {
          const vals = parsed.cols.map((c) => (typeof r[c] === 'number' ? r[c] : `'${String(r[c] ?? '').replace(/'/g, "''")}'`));
          return `INSERT INTO data (${parsed.cols.join(', ')}) VALUES (${vals.join(', ')});`;
        })
        .join('\n');
    }
    if (exportFmt === 'html') {
      const ths = parsed.cols.map((c) => `<th>${c}</th>`).join('');
      const trs = parsed.rows.map((r) => `<tr>${parsed.cols.map((c) => `<td>${String(r[c] ?? '')}</td>`).join('')}</tr>`).join('\n');
      return `<table>\n<thead><tr>${ths}</tr></thead>\n<tbody>\n${trs}\n</tbody>\n</table>`;
    }
    return '';
  }, [exportFmt, parsed]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          ariaLabel="CSV output"
          value={exportFmt}
          onChange={setExportFmt}
          tabs={[
            { id: 'table', label: 'Table Viewer' },
            { id: 'json', label: 'JSON' },
            { id: 'markdown', label: 'Markdown Table' },
            { id: 'sql', label: 'SQL INSERT' },
            { id: 'html', label: 'HTML Table' },
          ]}
        />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter rows..." className="input-field w-48 py-1 text-xs min-h-[32px]" />
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={exportText || input}
        problems={parsed.error ? [{ line: 1, col: 1, severity: 'error', message: parsed.error }] : []}
        stats={computeTextStats(input, null, !parsed.error)}
        inputPane={<FileDrop onTextLoaded={setInput}><CodeEditor value={input} onChange={setInput} language="plain" minHeight={300} ariaLabel="CSV input" /></FileDrop>}
        outputPane={
          exportFmt === 'table' ? (
            <div className="surface-card overflow-auto max-h-[340px]">
              <table className="w-full text-xs font-mono">
                <thead className="bg-[var(--surface-2)] border-b border-[var(--border-subtle)]">
                  <tr>{parsed.cols.map((c) => <th key={c} className="text-left p-2">{c}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {parsed.rows.slice(0, 200).map((r, i) => (
                    <tr key={i}>{parsed.cols.map((c) => <td key={c} className="p-2 text-secondary">{String(r[c] ?? '')}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <OutputPanel value={exportText} language={exportFmt === 'json' ? 'json' : exportFmt === 'sql' ? 'sql' : 'plain'} filename={`table.${exportFmt === 'markdown' ? 'md' : exportFmt}`} minHeight={300} />
          )
        }
      />
    </div>
  );
}

// 5. JSONL / FINE-TUNING DATASET TOOL
export function JsonlTool({ toolId, slug }: ToolComponentProps) {
  const [input, setInput] = useState('{"messages":[{"role":"user","content":"Hi"},{"role":"assistant","content":"Hello!"}]}\n{"messages":[{"role":"user","content":"2+2?"},{"role":"assistant","content":"4"}]}');
  const [dedupe, setDedupe] = useState(false);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const analysis = useMemo(() => {
    const lines = input.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const problems: ToolProblem[] = [];
    const seen = new Set<string>();
    const validRows: unknown[] = [];

    lines.forEach((line, idx) => {
      try {
        const obj = JSON.parse(line) as { messages?: { role?: string; content?: string }[] };
        if (dedupe) {
          const norm = JSON.stringify(obj);
          if (seen.has(norm)) return;
          seen.add(norm);
        }
        if (Array.isArray(obj.messages)) {
          const hasAssistant = obj.messages.some((m) => m.role === 'assistant' && String(m.content || '').trim());
          if (!hasAssistant) {
            problems.push({ line: idx + 1, col: 1, severity: 'warning', rule: 'missing-assistant', message: `Line ${idx + 1}: chat example has no non-empty assistant message.` });
          }
        }
        validRows.push(obj);
      } catch (e) {
        problems.push({ line: idx + 1, col: 1, severity: 'error', message: `Line ${idx + 1}: ${e instanceof Error ? e.message : 'Invalid JSON'}` });
      }
    });

    const outJson = JSON.stringify(validRows, null, 2);
    return { count: validRows.length, problems, outJson };
  }, [input, dedupe]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={input}
      onInputChange={setInput}
      output={analysis.outJson}
      problems={analysis.problems}
      stats={computeTextStats(input, null, !analysis.problems.some((p) => p.severity === 'error'))}
      primaryActions={
        <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
          <input type="checkbox" checked={dedupe} onChange={(e) => setDedupe(e.target.checked)} className="accent-[var(--accent)]" />
          <span>Deduplicate</span>
        </label>
      }
      inputPane={<FileDrop onTextLoaded={setInput}><CodeEditor value={input} onChange={setInput} language="json" problems={analysis.problems} minHeight={320} ariaLabel="JSONL input" /></FileDrop>}
      outputPane={<OutputPanel value={analysis.outJson} language="json" filename="dataset.json" label={`Parsed Records (${analysis.count})`} minHeight={320} />}
    />
  );
}
