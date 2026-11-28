'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Copy, Check, Download, Code2, WrapText, ArrowRight } from 'lucide-react';
import { CodeEditor, type CodeLanguage } from './CodeEditor';
import { copyToClipboard } from '@/lib/clipboard';
import { downloadText } from '@/lib/download';
import { setToolHandoff } from '@/lib/share-state';
import { cn } from '@/lib/utils';

const LARGE_PREVIEW_LIMIT = 512 * 1024; // 512 KB cap for live editor preview to avoid DOM lag

interface RelatedTarget {
  slug: string;
  name: string;
}

interface OutputPanelProps {
  value: string;
  language?: CodeLanguage;
  filename?: string;
  mime?: string;
  codeFenceLang?: string;
  relatedTargets?: RelatedTarget[];
  label?: string;
  minHeight?: number;
  extraActions?: React.ReactNode;
}

export function OutputPanel({
  value,
  language = 'plain',
  filename = 'output.txt',
  mime = 'text/plain;charset=utf-8',
  codeFenceLang,
  relatedTargets = [],
  label = 'Output',
  minHeight = 320,
  extraActions,
}: OutputPanelProps) {
  const [copied, setCopied] = useState(false);
  const [wrap, setWrap] = useState(true);
  const [showFullLarge, setShowFullLarge] = useState(false);

  const isTruncated = value.length > LARGE_PREVIEW_LIMIT && !showFullLarge;
  const displayValue = useMemo(
    () => (isTruncated ? value.slice(0, LARGE_PREVIEW_LIMIT) : value),
    [isTruncated, value],
  );

  const handleCopy = async () => {
    if (!value) return;
    const ok = await copyToClipboard(value, 'Copied output');
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!value) return;
    const lang = codeFenceLang ?? (language === 'plain' ? '' : language);
    await copyToClipboard(`\`\`\`${lang}\n${value}\n\`\`\``, 'Copied as Markdown block');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <span className="text-xs font-medium text-secondary">{label}</span>

        <div className="flex flex-wrap items-center gap-1">
          {extraActions}

          <button
            type="button"
            onClick={() => setWrap((w) => !w)}
            aria-pressed={wrap}
            title="Toggle line wrap"
            className={cn(
              'btn-ghost text-xs px-2 py-1',
              wrap && 'text-accent bg-[var(--accent-subtle)]',
            )}
          >
            <WrapText className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden sm:inline">Wrap</span>
          </button>

          <button
            type="button"
            disabled={!value}
            onClick={() => void handleCopyMarkdown()}
            title="Copy as Markdown code block"
            className="btn-ghost text-xs px-2 py-1"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden xl:inline">MD</span>
          </button>

          <button
            type="button"
            disabled={!value}
            onClick={() => downloadText(value, filename, mime)}
            className="btn-ghost text-xs px-2 py-1"
            title={`Download ${filename}`}
          >
            <Download className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden sm:inline">Download</span>
          </button>

          <button
            type="button"
            disabled={!value}
            onClick={() => void handleCopy()}
            className="btn-secondary text-xs px-2.5 py-1 min-h-[30px]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[var(--success)]" aria-hidden />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      <CodeEditor
        value={displayValue}
        language={language}
        readOnly
        wrap={wrap}
        minHeight={minHeight}
        ariaLabel={label}
        placeholder="Output will appear here..."
      />

      {isTruncated && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--surface-2)] px-3 py-2 text-xs">
          <span className="text-muted">
            Showing first 512 KB of {(new Blob([value]).size / (1024 * 1024)).toFixed(2)} MB for smooth scrolling.
            Copy and Download always use the full output.
          </span>
          <button
            type="button"
            onClick={() => setShowFullLarge(true)}
            className="text-accent hover:underline font-medium cursor-pointer"
          >
            Render all
          </button>
        </div>
      )}

      {value && relatedTargets.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          <span>Open in:</span>
          {relatedTargets.slice(0, 4).map((t) => (
            <Link
              key={t.slug}
              href={`/tools/${t.slug}`}
              onClick={() => setToolHandoff(t.slug, value)}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-secondary hover:text-foreground border border-[var(--border-subtle)] transition-colors"
            >
              <span>{t.name}</span>
              <ArrowRight className="w-3 h-3" aria-hidden />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
