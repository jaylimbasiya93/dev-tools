'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import {
  computeSpecificity,
  findUnusedCssSelectors,
  processCss,
  type CssMode,
  type CssSyntax,
  type CssToolOptions,
} from './cssEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const OPTION_FIELDS = [
  {
    key: 'syntax',
    label: 'Stylesheet syntax',
    type: 'select' as const,
    defaultValue: 'css',
    options: [
      { label: 'CSS', value: 'css' },
      { label: 'SCSS', value: 'scss' },
      { label: 'LESS', value: 'less' },
    ],
  },
  {
    key: 'indent',
    label: 'Indentation',
    type: 'radio' as const,
    defaultValue: '2',
    options: [
      { label: '2 spaces', value: '2' },
      { label: '4 spaces', value: '4' },
      { label: 'Tab', value: 'tab' },
    ],
  },
  {
    key: 'sortMode',
    label: 'Property sort order',
    type: 'radio' as const,
    defaultValue: 'grouped',
    options: [
      { label: 'Grouped (SMACSS)', value: 'grouped' },
      { label: 'Alphabetical', value: 'alpha' },
    ],
  },
  { key: 'rootPx', label: 'Root font-size (for px → rem)', type: 'number' as const, defaultValue: 16, min: 8, max: 32 },
];

export default function CssFormatterTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? '.card{padding:16px;display:flex;gap:12px;background:#0b1221;color:#fff;}',
  );
  const [input, setInput] = useState(initialInput);
  const [htmlCompare, setHtmlCompare] = useState('');
  const [view, setView] = useState<'code' | 'specificity' | 'unused'>('code');
  const [output, setOutput] = useState('');
  const [problems, setProblems] = useState<ToolProblem[]>([]);
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const defaults = useMemo<CssToolOptions & Record<string, unknown>>(
    () => ({
      mode: (initialMode as CssMode) || 'format',
      syntax: 'css',
      indent: '2',
      sortMode: 'grouped',
      rootPx: 16,
    }),
    [initialMode],
  );
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, defaults);

  const execute = useCallback(async (text: string, opts: CssToolOptions) => {
    const start = performance.now();
    const res = await processCss(text, opts);
    setDurationMs(Math.round((performance.now() - start) * 100) / 100);
    setOutput(res.output);
    setProblems(
      res.error ? [{ line: 1, col: 1, severity: 'error', message: res.error }] : [],
    );
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void execute(input, options), 200);
    return () => clearTimeout(t);
  }, [input, options, execute]);

  const specificities = useMemo(() => {
    const selectors = [...input.matchAll(/([^{}@]+)\{/g)].map((m) => m[1].trim()).join(', ');
    return computeSpecificity(selectors);
  }, [input]);

  const unusedSelectors = useMemo(
    () => findUnusedCssSelectors(input, htmlCompare),
    [input, htmlCompare],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            ariaLabel="CSS operation mode"
            value={options.mode}
            onChange={(mode) => setOptions((o) => ({ ...o, mode }))}
            tabs={[
              { id: 'format', label: 'Format' },
              { id: 'minify', label: 'Minify' },
              { id: 'sort', label: 'Sort Props' },
              { id: 'css-in-js', label: 'CSS-in-JS' },
              { id: 'tailwind', label: 'CSS → Tailwind' },
              { id: 'px-to-rem', label: 'px → rem' },
            ]}
          />
          <select
            aria-label="Stylesheet syntax"
            value={options.syntax}
            onChange={(e) => setOptions((o) => ({ ...o, syntax: e.target.value as CssSyntax }))}
            className="btn-secondary text-xs min-h-[32px]"
          >
            <option value="css">CSS</option>
            <option value="scss">SCSS</option>
            <option value="less">LESS</option>
          </select>
        </div>

        <Tabs
          ariaLabel="CSS inspection view"
          value={view}
          onChange={setView}
          tabs={[
            { id: 'code', label: 'Output' },
            { id: 'specificity', label: 'Specificity' },
            { id: 'unused', label: 'Unused Check' },
          ]}
        />
      </div>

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
        output={output}
        mode={options.mode}
        onRun={() => void execute(input, options)}
        problems={problems}
        stats={computeTextStats(output || input, durationMs, problems.length === 0, options.mode === 'minify' ? input : undefined)}
        acceptFile=".css,.scss,.less,.txt"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary block">Input ({options.syntax.toUpperCase()})</span>
              <CodeEditor
                value={input}
                onChange={setInput}
                language="css"
                problems={problems}
                ariaLabel="CSS input"
                minHeight={340}
              />
            </div>
          </FileDrop>
        }
        outputPane={
          view === 'code' ? (
            <OutputPanel
              value={output}
              language={options.mode === 'css-in-js' ? 'json' : options.mode === 'tailwind' ? 'plain' : 'css'}
              filename={options.mode === 'css-in-js' ? 'styles.json' : options.mode === 'minify' ? 'styles.min.css' : 'styles.css'}
              label="Output"
              minHeight={340}
            />
          ) : view === 'specificity' ? (
            <div className="surface-card p-3 space-y-2 text-xs max-h-[380px] overflow-auto">
              <p className="font-semibold text-foreground">Selector Specificity (IDs, Classes/Attrs, Elements)</p>
              {specificities.length === 0 ? (
                <p className="text-muted">No CSS rule selectors detected.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)] font-mono">
                  {specificities.map((s, i) => (
                    <li key={i} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-foreground truncate">{s.selector}</span>
                      <span className="badge text-accent shrink-0">{s.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              <span className="font-medium text-secondary block">Paste HTML to find unused CSS classes/IDs</span>
              <CodeEditor
                value={htmlCompare}
                onChange={setHtmlCompare}
                language="html"
                minHeight={180}
                maxHeight={220}
                placeholder="<div class='card'>...</div>"
                ariaLabel="HTML to check against CSS"
              />
              <div className="surface-card p-3">
                <p className="font-semibold text-foreground mb-1">
                  Potentially unused selectors ({unusedSelectors.length})
                </p>
                {unusedSelectors.length === 0 ? (
                  <p className="text-muted">Paste HTML above; matching selectors are found or none are unused.</p>
                ) : (
                  <ul className="font-mono text-[var(--warning)] space-y-0.5">
                    {unusedSelectors.map((sel) => <li key={sel}>• {sel}</li>)}
                  </ul>
                )}
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
