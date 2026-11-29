'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { processHtml, type HtmlMode, type HtmlToolOptions } from './htmlEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor, type CodeEditorHandle } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const OPTION_FIELDS = [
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
  { key: 'printWidth', label: 'Max line width', type: 'number' as const, defaultValue: 100, min: 40, max: 240 },
  { key: 'removeComments', label: 'Strip comments on minify', type: 'boolean' as const, defaultValue: true },
];

export default function HtmlFormatterTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? '<section class="card">\n  <h1>NexaTools</h1>\n  <p>Clean HTML.</p>\n</section>',
  );
  const [input, setInput] = useState(initialInput);
  const [view, setView] = useState<'output' | 'preview'>('output');
  const [output, setOutput] = useState('');
  const [problems, setProblems] = useState<ToolProblem[]>([]);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const editorRef = useRef<CodeEditorHandle | null>(null);

  const defaults = useMemo<HtmlToolOptions & Record<string, unknown>>(
    () => ({
      mode: (initialMode as HtmlMode) || 'format',
      indent: '2',
      printWidth: 100,
      removeComments: true,
      sortAttributes: false,
    }),
    [initialMode],
  );
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, defaults);

  const execute = useCallback(async (text: string, opts: HtmlToolOptions) => {
    const start = performance.now();
    const res = await processHtml(text, opts);
    setDurationMs(Math.round((performance.now() - start) * 100) / 100);
    setOutput(res.output);
    setProblems(
      res.error
        ? [...res.problems, { line: 1, col: 1, severity: 'error', message: res.error }]
        : res.problems,
    );
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void execute(input, options), 200);
    return () => clearTimeout(t);
  }, [input, options, execute]);

  const outLang = options.mode === 'jsx' ? 'typescript' : options.mode === 'markdown' ? 'markdown' : options.mode === 'text' ? 'plain' : 'html';
  const outExt = options.mode === 'jsx' ? 'Component.tsx' : options.mode === 'markdown' ? 'output.md' : options.mode === 'text' ? 'output.txt' : 'output.html';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          ariaLabel="HTML operation mode"
          value={options.mode}
          onChange={(mode) => setOptions((o) => ({ ...o, mode }))}
          tabs={[
            { id: 'format', label: 'Format' },
            { id: 'minify', label: 'Minify' },
            { id: 'jsx', label: 'HTML → JSX' },
            { id: 'markdown', label: 'HTML → Markdown' },
            { id: 'text', label: 'Plain Text' },
          ]}
        />
        <Tabs
          ariaLabel="HTML output view"
          value={view}
          onChange={setView}
          tabs={[
            { id: 'output', label: 'Code' },
            { id: 'preview', label: 'Sandboxed Preview' },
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
        onJumpToProblem={(line, col) => editorRef.current?.jumpTo(line, col)}
        stats={computeTextStats(output || input, durationMs, !problems.some((p) => p.severity === 'error'), options.mode === 'minify' ? input : undefined)}
        acceptFile=".html,.htm,.txt"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary block">Input HTML</span>
              <CodeEditor
                ref={editorRef}
                value={input}
                onChange={setInput}
                language="html"
                problems={problems}
                ariaLabel="HTML input"
                minHeight={340}
              />
            </div>
          </FileDrop>
        }
        outputPane={
          view === 'output' ? (
            <OutputPanel
              value={output}
              language={outLang}
              filename={outExt}
              label="Output"
              minHeight={340}
            />
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-secondary">Sandboxed Preview (scripts disabled)</span>
              </div>
              <iframe
                title="Sandboxed HTML preview"
                sandbox=""
                srcDoc={`<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:16px;margin:0;color:#111;background:#fff;">${input}</body></html>`}
                className="w-full h-[340px] rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-white"
              />
            </div>
          )
        }
      />
    </div>
  );
}
