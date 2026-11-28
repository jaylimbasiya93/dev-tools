import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-2)]', className)}
    />
  );
}

export function ToolWorkspaceSkeleton() {
  return (
    <div className="surface-card p-4 space-y-3" aria-busy="true" aria-label="Loading tool workspace">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-24" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-20" />
        </div>
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <Skeleton className="h-[380px] w-full" />
        <Skeleton className="h-[380px] w-full" />
      </div>
      <Skeleton className="h-8 w-full" />
    </div>
  );
}
