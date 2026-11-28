import type { Metadata } from 'next';
import Link from 'next/link';
import { BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'About',
  description: `Why ${BRAND.name} exists, our privacy-first principles, local storage architecture, and open tech stack.`,
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <article className="max-w-3xl mx-auto space-y-8 py-4">
      <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-3xl font-bold text-foreground">About {BRAND.name}</h1>
        <p className="text-sm text-secondary leading-relaxed">
          {BRAND.name} is a free, browser-based developer toolkit built so everyday formatting, decoding, conversion, and debugging tasks run cleanly without signups, ad clutter, or server uploads.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Principles</h2>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div className="surface-card p-4 space-y-1">
            <p className="font-semibold text-foreground">Privacy by default</p>
            <p className="text-muted leading-relaxed">Local tools process payloads strictly in browser memory and Web Workers.</p>
          </div>
          <div className="surface-card p-4 space-y-1">
            <p className="font-semibold text-foreground">Real depth</p>
            <p className="text-muted leading-relaxed">Diagnostic line numbers, multi-mode workspaces, presets, and export formats you actually reach for.</p>
          </div>
          <div className="surface-card p-4 space-y-1">
            <p className="font-semibold text-foreground">Speed & offline</p>
            <p className="text-muted leading-relaxed">Lazy-loaded CodeMirror 6, Web Workers for large inputs, and PWA offline caching.</p>
          </div>
        </div>
      </section>

      <section className="space-y-2 text-sm text-secondary">
        <h2 className="text-lg font-semibold text-foreground">What is stored locally</h2>
        <p>
          Theme, editor preferences, tool options, saved presets, favorites, and open document tabs live in your browser&apos;s <code className="font-mono text-xs">localStorage</code>. Optional run history lives in <code className="font-mono text-xs">IndexedDB</code> (disabled by default for sensitive security and token tools). You can wipe everything from <Link href="/settings" className="text-accent hover:underline">Settings</Link>.
        </p>
      </section>

      <section className="space-y-2 text-sm text-secondary">
        <h2 className="text-lg font-semibold text-foreground">Tech stack</h2>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li>Next.js App Router (static generation + dynamic OG images + metadata)</li>
          <li>React 19, TypeScript, Tailwind CSS v4 with OKLCH design tokens</li>
          <li>CodeMirror 6, Prettier standalone, jose (WebCrypto), hash-wasm, SVGO, culori, js-tiktoken</li>
        </ul>
      </section>

      <p className="text-xs text-muted">
        Questions or tool requests? <Link href="/contact" className="text-accent hover:underline">Contact {BRAND.email}</Link>.
      </p>
    </article>
  );
}
