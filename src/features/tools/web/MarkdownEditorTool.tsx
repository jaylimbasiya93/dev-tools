'use client';

import { useMemo, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import TurndownService from 'turndown';
import { Printer } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const README_TEMPLATES = [
  {
    id: 'oss',
    label: 'Open Source Library',
    content: '# Library Name\n\nConcise description of what it solves.\n\n## Installation\n\n```bash\nnpm install pkg-name\n```\n\n## Usage\n\n```ts\nimport { run } from "pkg-name";\n```\n\n## License\n\nMIT\n',
  },
  {
    id: 'api',
    label: 'REST API Service',
    content: '# Service API\n\n## Endpoints\n\n| Method | Path | Description |\n| --- | --- | --- |\n| `GET` | `/health` | Health probe |\n| `POST` | `/v1/items` | Create item |\n',
  },
  {
    id: 'ml',
    label: 'ML Model Card',
    content: '# Model Card\n\n- **Task:** Classification\n- **License:** Apache-2.0\n\n## Evaluation\n\n| Split | F1 | Accuracy |\n| --- | --- | --- |\n| Val | 0.91 | 92.4% |\n',
  },
];

export default function MarkdownEditorTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? README_TEMPLATES[0].content,
  );
  const [input, setInput] = useState(initialInput);
  const [mode, setMode] = useState<'preview' | 'html' | 'toc' | 'to-markdown'>(
    initialMode === 'to-markdown' ? 'to-markdown' : initialMode === 'html' ? 'html' : 'preview',
  );
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const sanitizedHtml = useMemo(() => {
    if (mode === 'to-markdown') return '';
    const raw = marked.parse(input, { gfm: true, breaks: false, async: false }) as string;
    if (typeof window === 'undefined') return raw;
    return DOMPurify.sanitize(raw);
  }, [input, mode]);

  const markdownFromHtml = useMemo(() => {
    if (mode !== 'to-markdown') return '';
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
    return td.turndown(input);
  }, [input, mode]);

  const toc = useMemo(() => {
    const lines = input.split(/\r?\n/);
    return lines
      .map((l) => l.match(/^(#{1,4})\s+(.+)$/))
      .filter(Boolean)
      .map((m) => {
        const level = m![1].length;
        const text = m![2].trim();
        const anchor = text.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
        return `${'  '.repeat(level - 1)}- [${text}](#${anchor})`;
      })
      .join('\n');
  }, [input]);

  const words = useMemo(() => (input.trim() ? input.trim().split(/\s+/).length : 0), [input]);
  const readMins = Math.max(1, Math.ceil(words / 200));

  const standaloneHtml = useMemo(
    () =>
      `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Document</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#111}pre{background:#f4f6f8;padding:12px;border-radius:6px;overflow:auto}code{font-family:ui-monospace,monospace}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d0d7de;padding:6px 10px;text-align:left}</style></head><body>${sanitizedHtml}</body></html>`,
    [sanitizedHtml],
  );

  const exportPdf = () => {
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) return;
    win.document.write(standaloneHtml);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          ariaLabel="Markdown view"
          value={mode}
          onChange={setMode}
          tabs={[
            { id: 'preview', label: 'Live Preview' },
            { id: 'html', label: 'Sanitized HTML' },
            { id: 'toc', label: 'Table of Contents' },
            { id: 'to-markdown', label: 'HTML → Markdown' },
          ]}
        />
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-muted">{words} words · ~{readMins} min read</span>
          <select
            aria-label="Insert template"
            defaultValue=""
            onChange={(e) => {
              const t = README_TEMPLATES.find((x) => x.id === e.target.value);
              if (t) setInput(t.content);
              e.target.value = '';
            }}
            className="btn-secondary text-xs min-h-[32px]"
          >
            <option value="" disabled>Templates…</option>
            {README_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <button type="button" onClick={exportPdf} className="btn-secondary text-xs min-h-[32px]">
            <Printer className="w-3.5 h-3.5" aria-hidden />
            <span>Print / PDF</span>
          </button>
        </div>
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
        output={mode === 'to-markdown' ? markdownFromHtml : mode === 'toc' ? toc : sanitizedHtml}
        stats={computeTextStats(input, null, true)}
        acceptFile=".md,.markdown,.html,.txt"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary block">
                {mode === 'to-markdown' ? 'Input HTML' : 'Markdown Source'}
              </span>
              <CodeEditor
                value={input}
                onChange={setInput}
                language={mode === 'to-markdown' ? 'html' : 'markdown'}
                minHeight={360}
                ariaLabel="Markdown or HTML input"
              />
            </div>
          </FileDrop>
        }
        outputPane={
          mode === 'preview' ? (
            <div className="space-y-2">
              <span className="text-xs font-medium text-secondary block">Sanitized Live Preview</span>
              <div
                className="prose prose-sm dark:prose-invert max-w-none rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-4 min-h-[360px] max-h-[540px] overflow-auto"
                dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
              />
            </div>
          ) : mode === 'html' ? (
            <OutputPanel value={sanitizedHtml} language="html" filename="document.html" label="Sanitized HTML" minHeight={360} />
          ) : mode === 'toc' ? (
            <OutputPanel value={toc || 'No headings (# .. ####) found.'} language="markdown" filename="TOC.md" label="Generated Table of Contents" minHeight={360} />
          ) : (
            <OutputPanel value={markdownFromHtml} language="markdown" filename="converted.md" label="Converted Markdown" minHeight={360} />
          )
        }
      />
    </div>
  );
}
