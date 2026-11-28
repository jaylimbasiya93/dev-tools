'use client';

import { useCallback, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ResizableSplitProps {
  left: ReactNode;
  right: ReactNode;
  orientation?: 'horizontal' | 'vertical';
  defaultRatio?: number;
  className?: string;
}

export function ResizableSplit({
  left,
  right,
  orientation = 'horizontal',
  defaultRatio = 50,
  className,
}: ResizableSplitProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ratio, setRatio] = useState(defaultRatio);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const el = containerRef.current;
      if (!el) return;
      setDragging(true);

      const move = (ev: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const raw =
          orientation === 'horizontal'
            ? ((ev.clientX - rect.left) / rect.width) * 100
            : ((ev.clientY - rect.top) / rect.height) * 100;
        setRatio(Math.min(78, Math.max(22, raw)));
      };

      const up = () => {
        setDragging(false);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    [orientation],
  );

  const isHorizontal = orientation === 'horizontal';

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex w-full gap-2',
        isHorizontal ? 'flex-col lg:flex-row' : 'flex-col',
        dragging && 'select-none',
        className,
      )}
    >
      <div
        className="min-w-0 flex-1 lg:flex-none"
        style={isHorizontal ? { flexBasis: `calc(${ratio}% - 6px)` } : { minHeight: '260px' }}
      >
        {left}
      </div>

      <div
        role="separator"
        aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
        aria-label="Resize panes"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') setRatio((r) => Math.max(22, r - 4));
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setRatio((r) => Math.min(78, r + 4));
        }}
        className={cn(
          'hidden lg:flex items-center justify-center shrink-0 rounded transition-colors focus-visible:outline-accent',
          isHorizontal
            ? 'w-2 cursor-col-resize hover:bg-[var(--accent-subtle)]'
            : 'h-2 cursor-row-resize hover:bg-[var(--accent-subtle)]',
        )}
      >
        <span
          className={cn(
            'rounded-full bg-[var(--border-default)]',
            isHorizontal ? 'w-0.5 h-8' : 'h-0.5 w-8',
          )}
        />
      </div>

      <div className="min-w-0 flex-1">{right}</div>
    </div>
  );
}
