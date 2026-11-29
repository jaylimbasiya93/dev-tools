import type { Metadata } from 'next';
import Link from 'next/link';
import { CATEGORIES } from '@/tools/categories';
import { TOOLS_META } from '@/tools/registry-meta';
import { CategoryIcon } from '@/components/ui/CategoryIcon';

export const metadata: Metadata = {
  title: 'Tool Categories',
  description: 'Explore NexaTools developer utilities organized by domain: Data, Web, API, Security, Text, Android, iOS, Cross-Platform, AI, Design and DevOps.',
  alternates: { canonical: '/categories' },
};

export default function CategoriesPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Categories</h1>
        <p className="text-sm text-secondary">Developer tools grouped by engineering workflow.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((c) => {
          const count = TOOLS_META.filter((t) => t.category === c.id).length;
          return (
            <Link
              key={c.id}
              href={`/categories/${c.id}`}
              className="surface-card surface-card-hover p-5 space-y-2 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <CategoryIcon name={c.iconName} className="w-5 h-5 text-accent" />
                  <span className="badge text-[10px]">{count} tools</span>
                </div>
                <h2 className="text-base font-semibold text-foreground">{c.name}</h2>
                <p className="text-xs text-muted leading-relaxed">{c.description}</p>
              </div>
              <span className="text-xs font-mono text-accent pt-2">Open hub →</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
