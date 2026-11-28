import type { Metadata } from 'next';
import Link from 'next/link';
import { BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `How ${BRAND.name} keeps your code, tokens, and files local in your browser.`,
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <article className="max-w-3xl mx-auto space-y-6 py-4 text-sm text-secondary leading-relaxed">
      <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-3xl font-bold text-foreground">Privacy Policy</h1>
        <p className="text-muted">Everything you paste into local tools stays on your device.</p>
      </header>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">What stays local</h2>
        <p>
          All local tools (JSON, HTML, CSS, JWT decoding/signing, UUIDs, passwords, hashes, image compression, token counting, color math, and diffs) run strictly inside your browser using JavaScript, WebCrypto, and WebAssembly. Your input data, keys, and files are never sent to {BRAND.name} servers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">What is stored in your browser</h2>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong className="text-foreground">localStorage:</strong> theme, accent, editor settings, favorites, recent tool slugs, saved presets, and custom LLM pricing overrides.</li>
          <li><strong className="text-foreground">IndexedDB:</strong> last 50 runs per tool for convenience. Disabled by default on sensitive tools (JWT Decoder, Hash Generator, Password Generator, .env Manager).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Tools labelled &ldquo;Uses network&rdquo;</h2>
        <p>
          A small set of tools (such as API Playground and GraphQL Tester) make outbound requests by nature. Those tools display a <code className="font-mono text-xs">Uses network</code> badge and send requests directly from your browser to the endpoint URL you enter.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">Analytics</h2>
        <p>
          {BRAND.name} does not collect tool inputs, pasted code, or cookies for ad tracking. Usage counters are stored locally on your device unless privacy-friendly aggregate page telemetry is enabled on the deployment.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">How to clear everything</h2>
        <p>
          Open <Link href="/settings" className="text-accent hover:underline">Settings</Link> and click <strong>Clear All Local Data</strong> to delete all stored preferences, presets, tabs, and IndexedDB history immediately.
        </p>
      </section>
    </article>
  );
}
