'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import {
  convertDataFormat,
  type DataFormat,
  type FormatConverterOptions,
} from './formatConverterEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor, type CodeLanguage } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const FORMATS: { value: DataFormat; label: string; lang: CodeLanguage; ext: string }[] = [
  { value: 'json', label: 'JSON', lang: 'json', ext: 'json' },
  { value: 'yaml', label: 'YAML', lang: 'yaml', ext: 'yaml' },
  { value: 'toml', label: 'TOML', lang: 'plain', ext: 'toml' },
  { value: 'xml', label: 'XML', lang: 'xml', ext: 'xml' },
  { value: 'csv', label: 'CSV', lang: 'plain', ext: 'csv' },
  { value: 'tsv', label: 'TSV', lang: 'plain', ext: 'tsv' },
  { value: 'env', label: '.env', lang: 'plain', ext: 'env' },
  { value: 'plist', label: 'Apple plist (XML)', lang: 'xml', ext: 'plist' },
];

const OPTION_FIELDS = [
  {
    key: 'indent',
    label: 'Indent spaces',
    type: 'radio' as const,
    defaultValue: '2',
    options: [
      { label: '2 spaces', value: '2' },
      { label: '4 spaces', value: '4' },
    ],
  },
  { key: 'flattenCsv', label: 'Flatten nested objects for CSV', type: 'boolean' as const, defaultValue: true },
  { key: 'csvDynamicTyping', label: 'Infer numbers/booleans from CSV', type: 'boolean' as const, defaultValue: true },
  { key: 'csvBom', label: 'Prepend UTF-8 BOM (CSV Excel)', type: 'boolean' as const, defaultValue: false },
  { key: 'sortKeys', label: 'Sort keys alphabetically', type: 'boolean' as const, defaultValue: false },
  { key: 'xmlRoot', label: 'XML root element', type: 'text' as const, defaultValue: 'root' },
  { key: 'xmlAttrPrefix', label: 'XML attribute prefix', type: 'text' as const, defaultValue: '@_' },
];

function inferDirections(initialMode?: string): { from: DataFormat; to: DataFormat } {
  switch (initialMode) {
    case 'yaml-to-json': return { from: 'yaml', to: 'json' };
    case 'json-to-csv': return { from: 'json', to: 'csv' };
    case 'csv-to-json': return { from: 'csv', to: 'json' };
    case 'json-to-xml': return { from: 'json', to: 'xml' };
    case 'xml-to-json': return { from: 'xml', to: 'json' };
    case 'json-to-yaml':
    default:
      return { from: 'json', to: 'yaml' };
  }
}

export default function FormatConverterTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const dirs = inferDirections(initialMode);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? '{"service":"nexatools","ports":[3000]}',
  );
  const [input, setInput] = useState(initialInput);

  const defaults = useMemo<FormatConverterOptions & Record<string, unknown>>(
    () => ({
      from: dirs.from,
      to: dirs.to,
      indent: 2,
      flattenCsv: true,
      csvDynamicTyping: true,
      csvBom: false,
      xmlRoot: 'root',
      xmlAttrPrefix: '@_',
      sortKeys: false,
    }),
    [dirs.from, dirs.to],
  );

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, defaults);
  const normalizedOpts = useMemo<FormatConverterOptions>(
    () => ({
      ...options,
      indent: Number(options.indent) === 4 ? 4 : 2,
    }),
    [options],
  );

  const result = useMemo(() => convertDataFormat(input, normalizedOpts), [input, normalizedOpts]);
  const fromMeta = FORMATS.find((f) => f.value === options.from) ?? FORMATS[0];
  const toMeta = FORMATS.find((f) => f.value === options.to) ?? FORMATS[1];

  const problems = result.error ? [{ line: 1, col: 1, severity: 'error' as const, message: result.error }] : [];

  const handleSwap = () => {
    setOptions((o) => ({ ...o, from: o.to, to: o.from }));
    if (result.output && !result.error) {
      setInput(result.output);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="font-medium text-secondary">From</label>
        <select
          aria-label="Source format"
          value={options.from}
          onChange={(e) => setOptions((o) => ({ ...o, from: e.target.value as DataFormat }))}
          className="input-field w-auto py-1.5 text-xs min-h-[34px]"
        >
          {FORMATS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>

        <span className="text-muted">→</span>

        <label className="font-medium text-secondary">To</label>
        <select
          aria-label="Target format"
          value={options.to}
          onChange={(e) => setOptions((o) => ({ ...o, to: e.target.value as DataFormat }))}
          className="input-field w-auto py-1.5 text-xs min-h-[34px]"
        >
          {FORMATS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {result.warnings.length > 0 && (
        <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--warning)]/40 bg-[var(--warning)]/10 px-3 py-2 text-xs text-[var(--warning)]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
          <div>{result.warnings.map((w, i) => <p key={i}>{w}</p>)}</div>
        </div>
      )}

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        optionFields={OPTION_FIELDS}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={result.output}
        onSwap={handleSwap}
        problems={problems}
        stats={computeTextStats(result.output, null, !result.error)}
        acceptFile=".json,.yaml,.yml,.toml,.xml,.csv,.tsv,.env,.plist,.txt"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary block">Input ({fromMeta.label})</span>
              <CodeEditor
                value={input}
                onChange={setInput}
                language={fromMeta.lang}
                problems={problems}
                ariaLabel="Source format input"
                minHeight={340}
              />
            </div>
          </FileDrop>
        }
        outputPane={
          <OutputPanel
            value={result.output}
            language={toMeta.lang}
            filename={`converted.${toMeta.ext}`}
            label={`Output (${toMeta.label})`}
            minHeight={340}
          />
        }
      />
    </div>
  );
}
