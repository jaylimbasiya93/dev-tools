import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/config/site-url';
import { TOOLS_META } from '@/tools/registry-meta';
import { CATEGORIES, PLATFORMS } from '@/tools/categories';
import { GUIDES } from '@/data/guides';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const now = new Date('2026-11-29');

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1.0 },
    { url: `${siteUrl}/tools`, lastModified: now, changeFrequency: 'daily', priority: 0.95 },
    { url: `${siteUrl}/categories`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/pipelines`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${siteUrl}/guides`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${siteUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/changelog`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 },
  ];

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((c) => ({
    url: `${siteUrl}/categories/${c.id}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.85,
  }));

  const platformPages: MetadataRoute.Sitemap = PLATFORMS.map((p) => ({
    url: `${siteUrl}/platforms/${p.id}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const toolPages: MetadataRoute.Sitemap = TOOLS_META.map((t) => ({
    url: `${siteUrl}/tools/${t.slug}`,
    lastModified: t.seo.lastUpdated ? new Date(t.seo.lastUpdated) : now,
    changeFrequency: 'weekly',
    priority: t.popular ? 0.9 : 0.8,
  }));

  const guidePages: MetadataRoute.Sitemap = GUIDES.map((g) => ({
    url: `${siteUrl}/guides/${g.slug}`,
    lastModified: new Date(g.dateModified),
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...staticPages, ...categoryPages, ...platformPages, ...guidePages, ...toolPages];
}
