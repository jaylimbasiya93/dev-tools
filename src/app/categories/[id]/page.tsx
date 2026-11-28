import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATEGORIES, getCategory } from '@/tools/categories';
import { getToolsByCategory } from '@/tools/registry-meta';
import type { CategoryId } from '@/tools/types';
import { ToolSummaryCard } from '@/components/home/HomeInteractive';
import { breadcrumbSchema } from '@/features/seo/jsonld';

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ id: c.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cat = getCategory(id as CategoryId);
  if (!cat) return { title: 'Category not found' };
  return {
    title: `${cat.name} Tools`,
    description: `${cat.description} Free, private, runs in your browser.`,
    alternates: { canonical: `/categories/${cat.id}` },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cat = getCategory(id as CategoryId);
  if (!cat) notFound();

  const tools = getToolsByCategory(cat.id);
  const bc = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Categories', path: '/categories' },
    { name: cat.name, path: `/categories/${cat.id}` },
  ]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(bc) }} />
      <nav aria-label="Breadcrumb" className="text-xs font-mono text-muted">
        <Link href="/" className="hover:text-foreground">Home</Link> /{' '}
        <Link href="/categories" className="hover:text-foreground">Categories</Link> /{' '}
        <span className="text-foreground">{cat.name}</span>
      </nav>

      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{cat.name}</h1>
        <p className="text-sm text-secondary max-w-2xl">{cat.description}</p>
      </header>

      {tools.length === 0 ? (
        <div className="surface-card p-6 text-sm text-muted">
          Tools for this category are scheduled in the upcoming catalog batch.{' '}
          <Link href="/tools" className="text-accent hover:underline">Browse available tools</Link>.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tools.map((t) => (
            <ToolSummaryCard key={t.slug} tool={t} />
          ))}
        </div>
      )}
    </div>
  );
}
