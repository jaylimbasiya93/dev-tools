import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GUIDES, getGuide } from '@/data/guides';
import { getToolMeta } from '@/tools/registry-meta';
import { breadcrumbSchema, techArticleSchema } from '@/features/seo/jsonld';

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) return { title: 'Guide not found' };
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: {
      type: 'article',
      title: g.title,
      description: g.description,
    },
  };
}

export default async function GuideDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const tools = guide.relatedTools.map((s) => getToolMeta(s)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  const schemas = [
    breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Guides', path: '/guides' },
      { name: guide.title, path: `/guides/${guide.slug}` },
    ]),
    techArticleSchema(guide),
  ];

  return (
    <article className="max-w-3xl mx-auto space-y-8 py-4">
      {schemas.map((s, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }} />
      ))}

      <nav aria-label="Breadcrumb" className="text-xs font-mono text-muted">
        <Link href="/" className="hover:text-foreground">Home</Link> /{' '}
        <Link href="/guides" className="hover:text-foreground">Guides</Link> /{' '}
        <span className="text-foreground">{guide.title}</span>
      </nav>

      <header className="space-y-2 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{guide.title}</h1>
        <p className="text-sm text-secondary">{guide.description}</p>
        <p className="text-xs font-mono text-muted">Updated {guide.dateModified}</p>
      </header>

      <div className="space-y-6">
        {guide.sections.map((sec) => (
          <section key={sec.heading} className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">{sec.heading}</h2>
            <p className="text-sm text-secondary leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>

      {tools.length > 0 && (
        <section className="pt-6 border-t border-[var(--border-subtle)] space-y-3">
          <h2 className="text-base font-semibold text-foreground">Try the related tools</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {tools.map((t) => (
              <Link key={t.slug} href={`/tools/${t.slug}`} className="surface-card surface-card-hover p-3.5 block">
                <p className="text-sm font-medium text-foreground">{t.name}</p>
                <p className="text-xs text-muted mt-0.5 line-clamp-1">{t.shortDescription}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
