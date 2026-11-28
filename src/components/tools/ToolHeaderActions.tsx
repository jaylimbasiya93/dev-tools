'use client';

import { Star } from 'lucide-react';
import { useToolStore } from '@/stores/toolStore';
import { cn } from '@/lib/utils';

export function ToolHeaderActions({ slug }: { slug: string }) {
  const favorites = useToolStore((s) => s.favorites);
  const toggleFavorite = useToolStore((s) => s.toggleFavorite);
  const isFav = favorites.includes(slug);

  return (
    <button
      type="button"
      onClick={() => toggleFavorite(slug)}
      aria-pressed={isFav}
      className={cn(
        'btn-secondary text-xs min-h-[34px]',
        isFav && 'border-[var(--warning)]/50 text-[var(--warning)]',
      )}
    >
      <Star className={cn('w-3.5 h-3.5', isFav && 'fill-current')} aria-hidden />
      <span>{isFav ? 'Favorited' : 'Favorite'}</span>
    </button>
  );
}
