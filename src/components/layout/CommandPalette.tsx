'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Sparkles, SunMoon, Download, Trash2, ArrowRight, X } from 'lucide-react';
import type { ToolIndexEntry } from '@/tools/types';
import { detectSmartPaste } from '@/tools/detectors';
import { useToolStore } from '@/stores/toolStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { setToolHandoff } from '@/lib/share-state';
import { clearToolHistory } from '@/lib/storage/historyDb';
import { downloadText } from '@/lib/download';
import { toast } from '@/stores/toastStore';
import { cn } from '@/lib/utils';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tools: ToolIndexEntry[];
}

export function CommandPalette({ open, onClose, tools }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const recent = useToolStore((s) => s.recent);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);

  const smartMatches = useMemo(() => {
    if (query.trim().length < 2) return [];
    return detectSmartPaste(query);
  }, [query]);

  const orderedTools = useMemo(() => {
    const q = query.toLowerCase().trim();
    const recentSet = new Set(recent);
    const sorted = [...tools].sort((a, b) => {
      const aRec = recentSet.has(a.slug) ? recent.indexOf(a.slug) : 999;
      const bRec = recentSet.has(b.slug) ? recent.indexOf(b.slug) : 999;
      if (aRec !== bRec) return aRec - bRec;
      return (b.popular ? 1 : 0) - (a.popular ? 1 : 0);
    });
    if (!q) return sorted.slice(0, 10);
    return sorted
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.shortDescription.toLowerCase().includes(q) ||
          t.slug.includes(q) ||
          t.keywords.some((k) => k.toLowerCase().includes(q)),
      )
      .slice(0, 12);
  }, [query, recent, tools]);

  const actions = useMemo(
    () => [
      {
        id: 'toggle-theme',
        label: 'Toggle Dark / Light Theme',
        icon: SunMoon,
        run: () => {
          toggleTheme();
          toast.info('Theme toggled');
        },
      },
      {
        id: 'export-settings',
        label: 'Export All Settings as JSON',
        icon: Download,
        run: () => {
          const s = useSettingsStore.getState();
          downloadText(JSON.stringify(s, null, 2), 'velomint-settings.json', 'application/json');
        },
      },
      {
        id: 'clear-history',
        label: 'Clear Local Run History',
        icon: Trash2,
        run: async () => {
          await clearToolHistory();
          toast.success('Local history cleared');
        },
      },
    ],
    [toggleTheme],
  );

  const filteredActions = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  const totalItems = smartMatches.length + orderedTools.length + filteredActions.length;

  const closeAndReset = useCallback(() => {
    setQuery('');
    setSelectedIndex(0);
    onClose();
  }, [onClose]);

  const navigateTool = useCallback(
    (slug: string, pasteInput?: string) => {
      if (pasteInput) setToolHandoff(slug, pasteInput);
      router.push(`/tools/${slug}`);
      closeAndReset();
    },
    [closeAndReset, router],
  );

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAndReset();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => (totalItems ? (i + 1) % totalItems : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => (totalItems ? (i - 1 + totalItems) % totalItems : 0));
      } else if (e.key === 'Enter' && totalItems > 0) {
        e.preventDefault();
        const safeIdx = Math.min(selectedIndex, totalItems - 1);
        if (safeIdx < smartMatches.length) {
          navigateTool(smartMatches[safeIdx].slug, query);
        } else if (safeIdx < smartMatches.length + orderedTools.length) {
          navigateTool(orderedTools[safeIdx - smartMatches.length].slug);
        } else {
          const act = filteredActions[safeIdx - smartMatches.length - orderedTools.length];
          void act?.run();
          closeAndReset();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    open,
    totalItems,
    selectedIndex,
    smartMatches,
    orderedTools,
    filteredActions,
    query,
    navigateTool,
    closeAndReset,
  ]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4">
      <div className="fixed inset-0 bg-black/60" onClick={closeAndReset} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="relative z-10 w-full max-w-xl rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--surface-1)] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-3.5 py-3 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-muted shrink-0" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search tools, keywords, actions, or paste JSON/JWT/cURL..."
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedIndex(0);
              }}
              aria-label="Clear search"
              className="btn-ghost p-1"
            >
              <X className="w-3.5 h-3.5" aria-hidden />
            </button>
          )}
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-2 text-xs">
          {smartMatches.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-accent flex items-center gap-1">
                <Sparkles className="w-3 h-3" aria-hidden />
                <span>Smart Paste Detected</span>
              </p>
              {smartMatches.map((m, idx) => {
                const active = idx === selectedIndex;
                return (
                  <button
                    key={m.slug}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => navigateTool(m.slug, query)}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-[var(--radius-sm)] flex items-center justify-between gap-2 cursor-pointer',
                      active ? 'bg-[var(--accent-subtle)] text-foreground' : 'text-secondary hover:bg-[var(--surface-2)]',
                    )}
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">{m.name}</span>
                      <span className="text-[11px] text-muted ml-2">{m.reason}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-accent font-mono shrink-0">
                      Open with input <ArrowRight className="w-3 h-3" aria-hidden />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {orderedTools.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-muted">
                {query ? `Tools (${orderedTools.length})` : recent.length > 0 ? 'Recent & Popular Tools' : 'Popular Tools'}
              </p>
              {orderedTools.map((tool, i) => {
                const idx = smartMatches.length + i;
                const active = idx === selectedIndex;
                return (
                  <button
                    key={tool.slug}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => navigateTool(tool.slug)}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-[var(--radius-sm)] flex items-center justify-between gap-3 cursor-pointer',
                      active ? 'bg-[var(--surface-2)] text-foreground' : 'text-secondary hover:bg-[var(--surface-2)]/60',
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="badge text-[10px] shrink-0">{tool.category}</span>
                      <span className="font-medium text-foreground truncate">{tool.name}</span>
                    </div>
                    <span className="text-[11px] text-muted truncate hidden sm:inline">
                      {tool.shortDescription}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredActions.length > 0 && (
            <div className="pt-1 border-t border-[var(--border-subtle)]">
              <p className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-muted">
                Actions
              </p>
              {filteredActions.map((act, i) => {
                const idx = smartMatches.length + orderedTools.length + i;
                const active = idx === selectedIndex;
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => {
                      void act.run();
                      closeAndReset();
                    }}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-[var(--radius-sm)] flex items-center gap-2.5 cursor-pointer',
                      active ? 'bg-[var(--surface-2)] text-foreground' : 'text-secondary hover:bg-[var(--surface-2)]/60',
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 text-muted" aria-hidden />
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="px-3.5 py-2 border-t border-[var(--border-subtle)] bg-[var(--surface-0)]/60 flex items-center justify-between text-[10px] font-mono text-muted">
          <div className="flex items-center gap-3">
            <span><kbd className="kbd">↑</kbd> <kbd className="kbd">↓</kbd> navigate</span>
            <span><kbd className="kbd">↵</kbd> open</span>
            <span><kbd className="kbd">esc</kbd> close</span>
          </div>
          <span>Smart Paste enabled</span>
        </footer>
      </div>
    </div>
  );
}
