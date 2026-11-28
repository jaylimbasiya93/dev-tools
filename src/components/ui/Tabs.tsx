'use client';

import { cn } from '@/lib/utils';

export interface TabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string | number;
}

interface TabsProps<T extends string> {
  tabs: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel = 'Tabs',
  className,
  size = 'sm',
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--surface-0)] p-1 border border-[var(--border-subtle)]',
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] font-medium transition-colors cursor-pointer whitespace-nowrap',
              size === 'sm' ? 'px-2.5 py-1 text-xs min-h-[30px]' : 'px-3 py-1.5 text-sm min-h-[38px]',
              active
                ? 'bg-[var(--surface-3)] text-foreground shadow-xs'
                : 'text-muted hover:text-foreground',
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="font-mono text-[10px] px-1 rounded bg-[var(--surface-2)] text-muted tabular-nums">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
