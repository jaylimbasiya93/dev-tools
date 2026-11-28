import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PLATFORMS, getPlatform } from '@/tools/categories';
import { getToolsByPlatform } from '@/tools/registry-meta';
import type { PlatformId } from '@/tools/types';
import { ToolSummaryCard } from '@/components/home/HomeInteractive';

export function generateStaticParams() {
  return PLATFORMS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const platform = getPlatform(id as PlatformId);
  if (!platform) return { title: 'Platform not found' };
  return {
    title: `${platform.name} Developer Tools`,
    description: `${platform.blurb} Free, private, runs in your browser.`,
    alternates: { canonical: `/platforms/${platform.id}` },
  };
}

export default async function PlatformPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const platform = getPlatform(id as PlatformId);
  if (!platform) notFound();

  const tools = getToolsByPlatform(platform.id);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <nav aria-label="Breadcrumb" className="text-xs font-mono text-muted">
        <Link href="/" className="hover:text-foreground">Home</Link> /{' '}
        <span className="text-foreground">{platform.name}</span>
      </nav>

      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{platform.name} Tools</h1>
        <p className="text-sm text-secondary max-w-2xl">{platform.blurb}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tools.map((t) => (
          <ToolSummaryCard key={t.slug} tool={t} />
        ))}
      </div>
    </div>
  );
}
