'use client';

import { useMemo, useState } from 'react';
import { Search, Star } from 'lucide-react';
import type { ToolIndexEntry } from '@/tools/types';
import { CATEGORIES } from '@/tools/categories';
import { ToolSummaryCard } from '@/components/home/HomeInteractive';
import { useToolStore } from '@/stores/toolStore';

export function ToolsDirectory({
  tools,
  initialQuery = '',
  initialFav = false,
}: {
  tools: ToolIndexEntry[];
  initialQuery?: string;
  initialFav?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [cat, setCat] = useState<string>('all');
  const [favOnly, setFavOnly] = useState(initialFav);
  const favorites = useToolStore((s) => s.favorites);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((t) => {
      if (cat !== 'all' && t.category !== cat) return false;
      if (favOnly && !favorites.includes(t.slug)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.slug.includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [tools, query, cat, favOnly, favorites]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools by name, keyword, or format..."
            aria-label="Search tools"
            className="input-field pl-9"
          />
        </div>
        <button
          type="button"
          onClick={() => setFavOnly((f) => !f)}
          aria-pressed={favOnly}
          className={favOnly ? 'btn-primary text-xs' : 'btn-secondary text-xs'}
        >
          <Star className={`w-3.5 h-3.5 ${favOnly ? 'fill-current' : ''}`} aria-hidden />
          <span>Favorites only</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCat('all')}
          className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
            cat === 'all'
              ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)] text-accent font-medium'
              : 'bg-[var(--surface-1)] border-[var(--border-subtle)] text-muted hover:text-foreground'
          }`}
        >
          All ({tools.length})
        </button>
        {CATEGORIES.map((c) => {
          const count = tools.filter((t) => t.category === c.id).length;
          if (count === 0) return null;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
                cat === c.id
                  ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)] text-accent font-medium'
                  : 'bg-[var(--surface-1)] border-[var(--border-subtle)] text-muted hover:text-foreground'
              }`}
            >
              {c.shortName} ({count})
            </button>
          );
        })}
      </div>

      <p className="text-xs font-mono text-muted">
        Showing {filtered.length} of {tools.length} tools
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((t) => (
          <ToolSummaryCard key={t.slug} tool={t} />
        ))}
      </div>
    </div>
  );
}
