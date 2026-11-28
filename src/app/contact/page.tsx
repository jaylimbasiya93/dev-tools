import type { Metadata } from 'next';
import { BRAND } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Request a Tool & Contact',
  description: `Suggest a tool or report a bug to the ${BRAND.name} team.`,
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <div className="max-w-xl mx-auto space-y-6 py-4">
      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-3xl font-bold text-foreground">Request a tool</h1>
        <p className="text-sm text-secondary">
          Found a bug, edge case, or missing developer utility? Email{' '}
          <a href={`mailto:${BRAND.email}`} className="text-accent hover:underline font-mono">
            {BRAND.email}
          </a>
          .
        </p>
      </header>

      <div className="surface-card p-5 space-y-3 text-xs sm:text-sm text-secondary">
        <p className="font-semibold text-foreground">Helpful details to include:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>The tool slug or URL where you noticed an issue.</li>
          <li>A non-sensitive sample input that reproduces the behavior.</li>
          <li>Your browser name and version.</li>
        </ul>
      </div>
    </div>
  );
}
