import type { Metadata } from 'next';
import { BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: `Terms of Service for using ${BRAND.name} browser-based developer utilities.`,
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <article className="max-w-3xl mx-auto space-y-6 py-4 text-sm text-secondary leading-relaxed">
      <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-3xl font-bold text-foreground">Terms of Service</h1>
      </header>
      <p>
        By using {BRAND.name}, you agree to use the utilities responsibly and at your own risk.
      </p>
      <h2 className="text-lg font-semibold text-foreground">No Warranty</h2>
      <p>
        All tools, estimates (including non-OpenAI token counts and reference LLM pricing), and generated code snippets are provided &ldquo;as is&rdquo; without warranty. Verify critical outputs in your own test suite before production deployment.
      </p>
      <h2 className="text-lg font-semibold text-foreground">Limitation of Liability</h2>
      <p>
        {BRAND.name} is not liable for damages arising from use of these client-side utilities.
      </p>
    </article>
  );
}
