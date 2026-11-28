'use client';

import { lazy, Suspense, useEffect, useMemo } from 'react';
import { getToolLoader } from '@/tools/registry';
import { ToolWorkspaceSkeleton } from '@/components/ui/Skeleton';
import { useToolStore } from '@/stores/toolStore';

interface ToolMountProps {
  toolId: string;
  slug: string;
  initialMode?: string;
}

export function ToolMount({ toolId, slug, initialMode }: ToolMountProps) {
  const recordUsage = useToolStore((s) => s.recordUsage);

  useEffect(() => {
    recordUsage(slug);
  }, [recordUsage, slug]);

  const LazyTool = useMemo(() => {
    const loader = getToolLoader(slug);
    if (!loader) return null;
    return lazy(loader);
  }, [slug]);

  if (!LazyTool) {
    return (
      <div className="surface-card p-6 text-sm text-muted">
        Tool implementation is unavailable for <code>{slug}</code>.
      </div>
    );
  }

  return (
    <Suspense fallback={<ToolWorkspaceSkeleton />}>
      <LazyTool toolId={toolId} slug={slug} initialMode={initialMode} />
    </Suspense>
  );
}
