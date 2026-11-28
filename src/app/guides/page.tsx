import type { Metadata } from 'next';
import Link from 'next/link';
import { GUIDES } from '@/data/guides';

export const metadata: Metadata = {
  title: 'Developer Guides',
  description: 'Technical guides on JSON, YAML, TOML, JWT security, UUID v7, regex, cron expressions, CSS units, mobile icons, and LLM tokens/costs.',
  alternates: { canonical: '/guides' },
};

export default function GuidesPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Developer Guides</h1>
        <p className="text-sm text-secondary">
          Concise engineering references linked directly to the browser tools.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <article key={g.slug} className="surface-card surface-card-hover p-5 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-foreground">
                <Link href={`/guides/${g.slug}`} className="hover:text-accent transition-colors">
                  {g.title}
                </Link>
              </h2>
              <p className="text-xs text-muted leading-relaxed">{g.description}</p>
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-muted pt-2 border-t border-[var(--border-subtle)]">
              <time dateTime={g.dateModified}>{g.dateModified}</time>
              <Link href={`/guides/${g.slug}`} className="text-accent hover:underline">
                Read guide →
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
