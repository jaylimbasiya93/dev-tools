'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Share2, ArrowDown } from 'lucide-react';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { encodeDecodeTransform } from '@/features/tools/text/TextDiffEncodingTools';
import { processJson } from '@/features/tools/data/jsonEngine';
import { generateCodeFromJson } from '@/features/tools/data/jsonToCodeEngine';
import { convertDataFormat } from '@/features/tools/data/formatConverterEngine';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { copyToClipboard } from '@/lib/clipboard';

type StepId =
  | 'base64-decode'
  | 'base64-encode'
  | 'url-decode'
  | 'url-encode'
  | 'json-format'
  | 'json-minify'
  | 'json-repair'
  | 'json-to-ts'
  | 'json-to-yaml'
  | 'yaml-to-json'
  | 'trim'
  | 'lowercase'
  | 'uppercase';

const STEP_OPTIONS: { id: StepId; label: string }[] = [
  { id: 'base64-decode', label: 'Base64 Decode' },
  { id: 'base64-encode', label: 'Base64 Encode' },
  { id: 'url-decode', label: 'URL Decode' },
  { id: 'url-encode', label: 'URL Encode' },
  { id: 'json-repair', label: 'JSON Auto-Fix (Repair)' },
  { id: 'json-format', label: 'JSON Format (2 spaces)' },
  { id: 'json-minify', label: 'JSON Minify' },
  { id: 'json-to-ts', label: 'JSON → TypeScript Interface' },
  { id: 'json-to-yaml', label: 'JSON → YAML' },
  { id: 'yaml-to-json', label: 'YAML → JSON' },
  { id: 'trim', label: 'Trim Whitespace' },
  { id: 'lowercase', label: 'Lowercase' },
  { id: 'uppercase', label: 'Uppercase' },
];

function runPipelineStep(step: StepId, value: string): { out: string; err?: string } {
  switch (step) {
    case 'base64-decode': {
      const r = encodeDecodeTransform(value, 'base64', 'decode');
      return { out: r.output, err: r.error };
    }
    case 'base64-encode': {
      const r = encodeDecodeTransform(value, 'base64', 'encode');
      return { out: r.output, err: r.error };
    }
    case 'url-decode': {
      const r = encodeDecodeTransform(value, 'url', 'decode');
      return { out: r.output, err: r.error };
    }
    case 'url-encode': {
      const r = encodeDecodeTransform(value, 'url', 'encode');
      return { out: r.output, err: r.error };
    }
    case 'json-format':
    case 'json-minify':
    case 'json-repair': {
      const r = processJson(value, {
        mode: step === 'json-minify' ? 'minify' : step === 'json-repair' ? 'repair' : 'format',
        parser: 'json',
        indent: '2',
        sortOrder: 'none',
        sortCaseSensitive: false,
        trailingNewline: false,
        escapeUnicode: false,
        compactShortArrays: false,
      });
      return { out: r.output, err: r.problems.find((p) => p.severity === 'error')?.message };
    }
    case 'json-to-ts': {
      const r = generateCodeFromJson(value, {
        target: 'typescript',
        rootName: 'Root',
        optionalFields: true,
        readonlyProps: false,
        exportTypes: true,
        naming: 'preserve',
      });
      return { out: r.output, err: r.error };
    }
    case 'json-to-yaml': {
      const r = convertDataFormat(value, {
        from: 'json',
        to: 'yaml',
        indent: 2,
        flattenCsv: true,
        csvDynamicTyping: true,
        csvBom: false,
        xmlRoot: 'root',
        xmlAttrPrefix: '@_',
        sortKeys: false,
      });
      return { out: r.output, err: r.error };
    }
    case 'yaml-to-json': {
      const r = convertDataFormat(value, {
        from: 'yaml',
        to: 'json',
        indent: 2,
        flattenCsv: true,
        csvDynamicTyping: true,
        csvBom: false,
        xmlRoot: 'root',
        xmlAttrPrefix: '@_',
        sortKeys: false,
      });
      return { out: r.output, err: r.error };
    }
    case 'trim':
      return { out: value.trim() };
    case 'lowercase':
      return { out: value.toLowerCase() };
    case 'uppercase':
      return { out: value.toUpperCase() };
  }
}

export default function PipelinesPage() {
  const [input, setInput] = useState('eyJpZCI6MSwibmFtZSI6IkFkYSIsInJvbGVzIjpbImFkbWluIl19');
  const [steps, setSteps] = useState<StepId[]>(['base64-decode', 'json-format', 'json-to-ts']);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (!hash.startsWith('#r=')) return;
    const id = window.setTimeout(() => {
      try {
        const decoded = JSON.parse(decompressFromEncodedURIComponent(hash.slice(3)) || '{}') as {
          steps?: StepId[];
          input?: string;
        };
        if (Array.isArray(decoded.steps) && decoded.steps.length > 0) setSteps(decoded.steps);
        if (typeof decoded.input === 'string') setInput(decoded.input);
      } catch {
        /* ignore invalid hash */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const execution = useMemo(() => {
    let cur = input;
    const traces: { step: StepId; output: string; error?: string }[] = [];
    for (const s of steps) {
      const res = runPipelineStep(s, cur);
      traces.push({ step: s, output: res.out, error: res.err });
      if (res.err) break;
      cur = res.out;
    }
    const finalOut = traces.length ? traces[traces.length - 1].output : input;
    const finalErr = traces.find((t) => t.error)?.error;
    return { traces, finalOut, finalErr };
  }, [input, steps]);

  const shareRecipe = async (includeInput: boolean) => {
    const payload = includeInput ? { steps, input } : { steps };
    const url = `${window.location.origin}/pipelines#r=${compressToEncodedURIComponent(JSON.stringify(payload))}`;
    await copyToClipboard(url, 'Pipeline recipe link copied');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Pipelines (Recipes)</h1>
          <p className="text-sm text-secondary">
            Chain multiple browser transformations together — output from each step feeds the next.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void shareRecipe(false)} className="btn-secondary text-xs">
            <Share2 className="w-3.5 h-3.5" /> Share Recipe
          </button>
          <button type="button" onClick={() => void shareRecipe(true)} className="btn-ghost text-xs">
            Share With Input
          </button>
        </div>
      </header>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        <section className="surface-card p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm text-foreground">Pipeline Steps</h2>
            <button
              type="button"
              onClick={() => setSteps((s) => [...s, 'json-format'])}
              className="btn-primary text-xs py-1 min-h-[28px]"
            >
              <Plus className="w-3 h-3" /> Add Step
            </button>
          </div>

          <div className="space-y-2">
            {steps.map((step, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-muted w-5">{idx + 1}.</span>
                  <select
                    aria-label={`Step ${idx + 1}`}
                    value={step}
                    onChange={(e) =>
                      setSteps((prev) => prev.map((x, i) => (i === idx ? (e.target.value as StepId) : x)))
                    }
                    className="input-field py-1 text-xs min-h-[32px] flex-1"
                  >
                    {STEP_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSteps((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove step ${idx + 1}`}
                      className="btn-ghost p-1 text-[var(--danger)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {idx < steps.length - 1 && (
                  <div className="pl-6 text-muted">
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden />
                  </div>
                )}
              </div>
            ))}
          </div>

          {execution.finalErr && (
            <p className="rounded bg-[var(--danger)]/10 border border-[var(--danger)]/40 p-2 text-[var(--danger)] font-mono">
              {execution.finalErr}
            </p>
          )}
        </section>

        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-medium text-secondary block">Pipeline Input</span>
            <CodeEditor value={input} onChange={setInput} language="plain" minHeight={360} ariaLabel="Pipeline input" />
          </div>
          <OutputPanel value={execution.finalOut} language="typescript" filename="pipeline-output.txt" label="Final Output" minHeight={360} />
        </div>
      </div>
    </div>
  );
}
