import type { Metadata } from 'next';
import { TOOLS_META, TOOLS_NAV } from '@/tools/registry-meta';
import { ToolsDirectory } from '@/components/tools/ToolsDirectory';

export const metadata: Metadata = {
  title: 'Developer Tools Directory',
  description: `Browse ${TOOLS_META.length}+ free, browser-based developer tools for formatting, encoding, API debugging, security, design and AI work.`,
  alternates: { canonical: '/tools' },
};

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; fav?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Developer Tools Directory</h1>
        <p className="text-sm text-secondary">
          {TOOLS_META.length}+ local-first utilities. Search, filter by category, or star tools you use daily.
        </p>
      </header>
      <ToolsDirectory
        tools={TOOLS_NAV}
        initialQuery={sp.q ?? ''}
        initialFav={sp.fav === '1'}
      />
    </div>
  );
}
