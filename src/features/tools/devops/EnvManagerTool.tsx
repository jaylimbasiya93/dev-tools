'use client';

import { useMemo, useState } from 'react';
import yaml from 'yaml';
import { Eye, EyeOff } from 'lucide-react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

interface EnvEntry {
  key: string;
  value: string;
  line: number;
}

function parseEnvLines(raw: string): { entries: EnvEntry[]; duplicates: ToolProblem[] } {
  const entries: EnvEntry[] = [];
  const seen = new Map<string, number>();
  const duplicates: ToolProblem[] = [];

  raw.split(/\r?\n/).forEach((line, idx) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const clean = t.startsWith('export ') ? t.slice(7).trim() : t;
    const eq = clean.indexOf('=');
    if (eq === -1) return;
    const key = clean.slice(0, eq).trim();
    let value = clean.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (seen.has(key)) {
      duplicates.push({
        line: idx + 1,
        col: 1,
        severity: 'warning',
        rule: 'duplicate-env-key',
        message: `Duplicate key "${key}" (previously defined on line ${seen.get(key)}).`,
      });
    } else {
      seen.set(key, idx + 1);
    }
    entries.push({ key, value, line: idx + 1 });
  });

  return { entries, duplicates };
}

export default function EnvManagerTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? 'PORT=3000\nNODE_ENV=production');
  const [envA, setEnvA] = useState(initialInput);
  const [envB, setEnvB] = useState(meta?.samples[0]?.secondaryInput ?? 'PORT=3000\nDEBUG=true');
  const [redact, setRedact] = useState(true);
  const [exportFmt, setExportFmt] = useState<'table' | 'json' | 'yaml' | 'k8s' | 'example' | 'diff'>('table');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const parsedA = useMemo(() => parseEnvLines(envA), [envA]);
  const parsedB = useMemo(() => parseEnvLines(envB), [envB]);

  const mapA = useMemo(() => Object.fromEntries(parsedA.entries.map((e) => [e.key, redact ? '***' : e.value])), [parsedA.entries, redact]);

  const output = useMemo(() => {
    if (exportFmt === 'json') return JSON.stringify(mapA, null, 2);
    if (exportFmt === 'yaml') return yaml.stringify(mapA);
    if (exportFmt === 'k8s') {
      const data: Record<string, string> = {};
      for (const e of parsedA.entries) {
        data[e.key] = btoa(redact ? 'REPLACE_ME' : e.value);
      }
      return yaml.stringify({ apiVersion: 'v1', kind: 'Secret', metadata: { name: 'app-secrets' }, type: 'Opaque', data });
    }
    if (exportFmt === 'example') {
      return parsedA.entries.map((e) => `${e.key}=`).join('\n');
    }
    if (exportFmt === 'diff') {
      const keysA = new Map(parsedA.entries.map((e) => [e.key, e.value]));
      const keysB = new Map(parsedB.entries.map((e) => [e.key, e.value]));
      const allKeys = [...new Set([...keysA.keys(), ...keysB.keys()])].sort();
      return allKeys
        .map((k) => {
          const inA = keysA.has(k);
          const inB = keysB.has(k);
          if (inA && !inB) return `- ${k} (only in Primary)`;
          if (!inA && inB) return `+ ${k} (only in Secondary)`;
          if (keysA.get(k) !== keysB.get(k)) return `~ ${k} (value differs)`;
          return `= ${k}`;
        })
        .join('\n');
    }
    return JSON.stringify(mapA, null, 2);
  }, [exportFmt, mapA, parsedA.entries, parsedB.entries, redact]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          ariaLabel=".env view"
          value={exportFmt}
          onChange={setExportFmt}
          tabs={[
            { id: 'table', label: 'Table' },
            { id: 'diff', label: 'Diff Two .env' },
            { id: 'example', label: '.env.example' },
            { id: 'json', label: 'JSON' },
            { id: 'yaml', label: 'YAML' },
            { id: 'k8s', label: 'K8s Secret' },
          ]}
        />
        <button type="button" onClick={() => setRedact((r) => !r)} className="btn-secondary text-xs min-h-[32px]">
          {redact ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{redact ? 'Secrets Redacted' : 'Showing Values'}</span>
        </button>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        sensitive
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={envA}
        onInputChange={setEnvA}
        secondaryInput={envB}
        onSecondaryInputChange={setEnvB}
        output={output}
        problems={parsedA.duplicates}
        stats={computeTextStats(envA, null, parsedA.duplicates.length === 0)}
        inputPane={
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-secondary block">Primary .env</span>
              <textarea value={envA} onChange={(e) => setEnvA(e.target.value)} rows={exportFmt === 'diff' ? 7 : 12} className="input-field font-mono text-xs" />
            </label>
            {exportFmt === 'diff' && (
              <label className="block space-y-1">
                <span className="font-medium text-secondary block">Secondary .env (to compare)</span>
                <textarea value={envB} onChange={(e) => setEnvB(e.target.value)} rows={7} className="input-field font-mono text-xs" />
              </label>
            )}
          </div>
        }
        outputPane={
          exportFmt === 'table' ? (
            <div className="surface-card overflow-auto max-h-[340px]">
              <table className="w-full text-xs font-mono">
                <thead className="bg-[var(--surface-2)] border-b border-[var(--border-subtle)] text-muted">
                  <tr><th className="text-left p-2.5">Key</th><th className="text-left p-2.5">Value</th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {parsedA.entries.map((e) => (
                    <tr key={`${e.line}:${e.key}`}>
                      <td className="p-2.5 text-accent">{e.key}</td>
                      <td className="p-2.5 text-secondary break-all">{redact ? '••••••••' : e.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <OutputPanel
              value={output}
              language={exportFmt === 'json' ? 'json' : exportFmt === 'yaml' || exportFmt === 'k8s' ? 'yaml' : 'plain'}
              filename={exportFmt === 'example' ? '.env.example' : exportFmt === 'k8s' ? 'secret.yaml' : `env.${exportFmt}`}
              minHeight={300}
            />
          )
        }
      />
    </div>
  );
}
