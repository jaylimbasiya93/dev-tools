'use client';

import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { getAllToolLoaders } from '@/tools/registry';
import type { ToolComponentProps } from '@/tools/types';
import { ToolWorkspaceSkeleton } from '@/components/ui/Skeleton';
import { useToolStore } from '@/stores/toolStore';

interface ToolMountProps {
  toolId: string;
  slug: string;
  initialMode?: string;
}

const LAZY_TOOL_COMPONENTS: Record<string, LazyExoticComponent<ComponentType<ToolComponentProps>>> = Object.fromEntries(
  Object.entries(getAllToolLoaders()).map(([slugKey, loader]) => [slugKey, lazy(loader)]),
);

export function ToolMount({ toolId, slug, initialMode }: ToolMountProps) {
  const recordUsage = useToolStore((s) => s.recordUsage);

  useEffect(() => {
    recordUsage(slug);
  }, [recordUsage, slug]);

  const LazyTool = LAZY_TOOL_COMPONENTS[slug];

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
