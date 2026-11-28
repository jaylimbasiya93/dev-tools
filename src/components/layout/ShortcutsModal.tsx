'use client';

import { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';

const SHORTCUTS = [
  { keys: ['⌘/Ctrl', 'K'], label: 'Open command palette & search' },
  { keys: ['/'], label: 'Focus search input' },
  { keys: ['⌘/Ctrl', '↵'], label: 'Run active tool' },
  { keys: ['⌘/Ctrl', '⇧', 'C'], label: 'Copy tool output' },
  { keys: ['⇧', 'Alt', 'F'], label: 'Format current input' },
  { keys: ['⌘/Ctrl', ','], label: 'Toggle options drawer' },
  { keys: ['?'], label: 'Open this shortcuts modal' },
  { keys: ['G', 'H'], label: 'Go to Home' },
] as const;

export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="relative z-10 w-full max-w-md rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--surface-1)] shadow-2xl overflow-hidden"
      >
        <header className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-accent" aria-hidden />
            <h2 id="shortcuts-title" className="text-sm font-semibold text-foreground">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="btn-ghost p-1"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        </header>

        <ul className="divide-y divide-[var(--border-subtle)] px-4 py-2 text-xs">
          {SHORTCUTS.map((s) => (
            <li key={s.label} className="flex items-center justify-between py-2.5 gap-4">
              <span className="text-secondary">{s.label}</span>
              <span className="flex items-center gap-1 shrink-0">
                {s.keys.map((k) => (
                  <kbd key={k} className="kbd">
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
