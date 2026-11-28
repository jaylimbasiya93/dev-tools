'use client';

import { AlertCircle, AlertTriangle, Info, Wrench } from 'lucide-react';
import type { ToolProblem } from '@/tools/types';

interface ProblemsPanelProps {
  problems: ToolProblem[];
  onJump?: (line: number, col: number) => void;
  onAutoFix?: () => void;
  autoFixLabel?: string;
}

export function ProblemsPanel({
  problems,
  onJump,
  onAutoFix,
  autoFixLabel = 'Auto-fix',
}: ProblemsPanelProps) {
  if (problems.length === 0) return null;

  return (
    <section
      aria-label="Problems"
      className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-1)] overflow-hidden"
    >
      <header className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--surface-2)] text-xs">
        <span className="font-semibold text-foreground tabular-nums">
          Problems ({problems.length})
        </span>
        {onAutoFix && (
          <button
            type="button"
            onClick={onAutoFix}
            className="btn-primary text-[11px] px-2.5 py-1 min-h-[26px]"
          >
            <Wrench className="w-3 h-3" aria-hidden />
            <span>{autoFixLabel}</span>
          </button>
        )}
      </header>

      <ul className="max-h-40 overflow-y-auto divide-y divide-[var(--border-subtle)]">
        {problems.map((p, idx) => (
          <li key={`${p.line}:${p.col}:${idx}`}>
            <button
              type="button"
              onClick={() => onJump?.(p.line, p.col)}
              className="w-full text-left px-3 py-2 hover:bg-[var(--surface-2)] flex items-start gap-2.5 text-xs transition-colors cursor-pointer"
            >
              {p.severity === 'error' && (
                <AlertCircle className="w-3.5 h-3.5 text-[var(--danger)] shrink-0 mt-0.5" aria-label="Error" />
              )}
              {p.severity === 'warning' && (
                <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)] shrink-0 mt-0.5" aria-label="Warning" />
              )}
              {p.severity === 'info' && (
                <Info className="w-3.5 h-3.5 text-[var(--info)] shrink-0 mt-0.5" aria-label="Info" />
              )}

              <div className="min-w-0 flex-1">
                <p className="text-foreground font-medium">
                  {p.message}
                  {p.rule && (
                    <span className="ml-2 font-mono text-[10px] text-muted">[{p.rule}]</span>
                  )}
                </p>
                {p.suggestion && (
                  <p className="text-[11px] text-muted mt-0.5">Suggestion: {p.suggestion}</p>
                )}
              </div>

              <span className="font-mono text-[11px] text-muted tabular-nums shrink-0">
                Ln {p.line}, Col {p.col}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
