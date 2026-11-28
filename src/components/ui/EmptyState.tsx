'use client';

import type { ReactNode } from 'react';
import { FileCode2 } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] bg-[var(--surface-0)]/50">
      <div className="w-9 h-9 rounded-md bg-[var(--surface-2)] border border-[var(--border-subtle)] flex items-center justify-center text-muted mb-3">
        {icon ?? <FileCode2 className="w-4 h-4" aria-hidden />}
      </div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-xs text-muted mt-1 max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{action}</div>}
    </div>
  );
}
