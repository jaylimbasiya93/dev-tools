import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShieldCheck, Wifi } from 'lucide-react';
import { TOOLS_META, getToolMeta } from '@/tools/registry-meta';
import { getCategory } from '@/tools/categories';
import { getSiteUrl } from '@/config/site-url';
import { BRAND } from '@/config/brand';
import { ToolMount } from '@/components/tools/ToolMount';
import { ToolHeaderActions } from '@/components/tools/ToolHeaderActions';
import { ToolStaticContent } from '@/components/tools/ToolStaticContent';
import {
  breadcrumbSchema,
  faqPageSchema,
  softwareApplicationSchema,
} from '@/features/seo/jsonld';

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return TOOLS_META.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolMeta(slug);
  if (!tool) return { title: 'Tool not found' };

  const siteUrl = getSiteUrl();
  const fullUrl = `${siteUrl}/tools/${tool.slug}`;

  return {
    title: tool.seo.title,
    description: tool.seo.description,
    alternates: {
      canonical: `/tools/${tool.slug}`,
    },
    openGraph: {
      type: 'website',
      url: fullUrl,
      title: `${tool.seo.title} | ${BRAND.name}`,
      description: tool.seo.description,
      siteName: BRAND.name,
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${tool.seo.title} | ${BRAND.name}`,
      description: tool.seo.description,
    },
  };
}

export default async function ToolPage({ params }: PageProps) {
  const { slug } = await params;
  const tool = getToolMeta(slug);
  if (!tool) notFound();

  const cat = getCategory(tool.category);
  const related = tool.related
    .map((id) => getToolMeta(id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const schemas = [
    breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Tools', path: '/tools' },
      ...(cat ? [{ name: cat.name, path: `/categories/${cat.id}` }] : []),
      { name: tool.name, path: `/tools/${tool.slug}` },
    ]),
    softwareApplicationSchema(tool),
    faqPageSchema(tool.seo.faq),
  ];

  return (
    <div className="max-w-7xl mx-auto">
      {schemas.map((schema, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs font-mono text-muted mb-3">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li><Link href="/" className="hover:text-foreground">Home</Link></li>
          <li aria-hidden>/</li>
          <li><Link href="/tools" className="hover:text-foreground">Tools</Link></li>
          {cat && (
            <>
              <li aria-hidden>/</li>
              <li><Link href={`/categories/${cat.id}`} className="hover:text-foreground">{cat.shortName}</Link></li>
            </>
          )}
          <li aria-hidden>/</li>
          <li className="text-foreground font-medium">{tool.name}</li>
        </ol>
      </nav>

      {/* Tool Header */}
      <header className="flex flex-wrap items-start justify-between gap-4 pb-5 mb-5 border-b border-[var(--border-subtle)]">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
              {tool.seo.h1}
            </h1>
            {tool.uses_network ? (
              <span className="badge badge-warning">
                <Wifi className="w-3 h-3" aria-hidden />
                Uses network
              </span>
            ) : (
              <span className="badge badge-accent">
                <ShieldCheck className="w-3 h-3" aria-hidden />
                Runs locally
              </span>
            )}
          </div>
          <p className="text-sm text-secondary">{tool.shortDescription}</p>
        </div>

        <ToolHeaderActions slug={tool.slug} />
      </header>

      {/* Interactive Workspace */}
      <section aria-label={`${tool.name} workspace`}>
        <ToolMount toolId={tool.id} slug={tool.slug} initialMode={tool.initialMode} />
      </section>

      {/* Server-rendered Static Content Block */}
      <ToolStaticContent tool={tool} relatedTools={related} />
    </div>
  );
}
