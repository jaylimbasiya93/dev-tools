import type { Metadata } from 'next';
import { BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Changelog',
  description: `Release history and overhaul updates for ${BRAND.name}.`,
  alternates: { canonical: '/changelog' },
};

const ENTRIES = [
  {
    version: '2.0.0',
    date: '2026-11-28',
    items: [
      'Migrated to Next.js App Router with static generation, per-route metadata, canonical URLs, sitemap, and PNG 1200x630 Open Graph images.',
      'Rebuilt flagship tools with CodeMirror 6, Web Workers, Tree/Table views, JSONPath, AJV Schema validation, jose JWT verification, hash-wasm, SVGO, and culori OKLCH.',
      'Added Smart Paste detection, Command Palette (Cmd/Ctrl+K), Pipelines recipe builder, Global Settings, and PWA offline support.',
      'Added AI & ML tools (LLM Token Counter with js-tiktoken and editable LLM API Cost Calculator).',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-06-01',
    items: ['Initial Vite SPA release.'],
  },
];

export default function ChangelogPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6 py-4">
      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-3xl font-bold text-foreground">Changelog</h1>
        <p className="text-sm text-secondary">Release notes for {BRAND.name}.</p>
      </header>
      <div className="space-y-4">
        {ENTRIES.map((e) => (
          <article key={e.version} className="surface-card p-5 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-accent font-mono">v{e.version}</h2>
              <time className="text-xs font-mono text-muted">{e.date}</time>
            </div>
            <ul className="list-disc pl-5 text-xs sm:text-sm text-secondary space-y-1">
              {e.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}
