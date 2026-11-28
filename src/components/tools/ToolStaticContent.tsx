import Link from 'next/link';
import type { ToolIndexEntry } from '@/tools/types';
import { ShieldCheck, Wifi, ArrowRight } from 'lucide-react';

interface ToolStaticContentProps {
  tool: ToolIndexEntry;
  relatedTools: ToolIndexEntry[];
}

export function ToolStaticContent({ tool, relatedTools }: ToolStaticContentProps) {
  const { seo } = tool;

  return (
    <div className="mt-10 space-y-10 border-t border-[var(--border-subtle)] pt-8">
      <section aria-labelledby="what-is-heading" className="space-y-3">
        <h2 id="what-is-heading" className="text-lg font-semibold text-foreground">
          What is {tool.name}?
        </h2>
        <p className="text-sm text-secondary leading-relaxed max-w-3xl">{seo.intro}</p>
      </section>

      <section aria-labelledby="how-to-heading" className="space-y-4">
        <h2 id="how-to-heading" className="text-lg font-semibold text-foreground">
          How to use {tool.name}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {seo.how.map((step, i) => (
            <li key={i} className="surface-card p-4 space-y-1.5">
              <span className="badge font-mono text-[10px]">Step {i + 1}</span>
              <p className="text-xs sm:text-sm text-secondary leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features-heading" className="space-y-4">
        <h2 id="features-heading" className="text-lg font-semibold text-foreground">
          Features
        </h2>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {seo.features.map((feat, i) => (
            <li key={i} className="surface-card px-4 py-3 text-xs sm:text-sm text-secondary flex items-start gap-2">
              <span className="text-accent font-mono mt-0.5" aria-hidden>✓</span>
              <span>{feat}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="example-heading" className="space-y-3">
        <h2 id="example-heading" className="text-lg font-semibold text-foreground">
          Example
        </h2>
        <div className="surface-card p-4 space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-[11px] font-mono uppercase text-muted mb-1">Input</p>
              <pre className="rounded-[var(--radius-sm)] bg-[var(--surface-0)] border border-[var(--border-subtle)] p-3 text-xs font-mono text-secondary overflow-x-auto">
                {seo.example.input}
              </pre>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase text-muted mb-1">Output</p>
              <pre className="rounded-[var(--radius-sm)] bg-[var(--surface-0)] border border-[var(--border-subtle)] p-3 text-xs font-mono text-foreground overflow-x-auto">
                {seo.example.output}
              </pre>
            </div>
          </div>
          <p className="text-xs text-muted">{seo.example.explanation}</p>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="space-y-4">
        <h2 id="faq-heading" className="text-lg font-semibold text-foreground">
          Frequently asked questions
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          {seo.faq.map((item) => (
            <details key={item.q} className="surface-card p-4 group" open>
              <summary className="cursor-pointer font-semibold text-sm text-foreground list-none flex items-center justify-between gap-2">
                <span>{item.q}</span>
              </summary>
              <p className="text-xs sm:text-sm text-secondary mt-2 leading-relaxed">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {relatedTools.length > 0 && (
        <section aria-labelledby="related-heading" className="space-y-4">
          <h2 id="related-heading" className="text-lg font-semibold text-foreground">
            Related tools
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {relatedTools.map((rel) => (
              <Link
                key={rel.slug}
                href={`/tools/${rel.slug}`}
                className="surface-card surface-card-hover p-4 flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground group-hover:text-accent transition-colors truncate">
                    {rel.name}
                  </p>
                  <p className="text-xs text-muted mt-0.5 line-clamp-1">{rel.shortDescription}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted group-hover:text-accent shrink-0" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      <aside className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-3 text-xs text-muted">
        <div className="flex items-center gap-2">
          {tool.uses_network ? (
            <>
              <Wifi className="w-4 h-4 text-[var(--warning)] shrink-0" aria-hidden />
              <span>
                <strong className="text-foreground">Uses network:</strong>{' '}
                {tool.networkNote ?? 'Requests are sent directly from your browser to the destination you specify.'}
              </span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-accent shrink-0" aria-hidden />
              <span>
                <strong className="text-foreground">Runs locally in your browser.</strong> Input, tokens, and files never leave your device.
              </span>
            </>
          )}
        </div>
        {seo.lastUpdated && <span className="font-mono">Updated {seo.lastUpdated}</span>}
      </aside>
    </div>
  );
}
