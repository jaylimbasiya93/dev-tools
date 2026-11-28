import { BRAND } from '@/config/brand';
import { SITE } from '@/config/site';
import { getSiteUrl } from '@/config/site-url';
import type { ToolFaqItem, ToolIndexEntry } from '@/tools/types';

export function organizationSchema() {
  const url = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${url}/#organization`,
    name: BRAND.name,
    url,
    logo: {
      '@type': 'ImageObject',
      url: `${url}/logo.svg`,
    },
    description: SITE.defaultDescription,
    email: BRAND.email,
    foundingDate: BRAND.founded,
  };
}

export function websiteSchema() {
  const url = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${url}/#website`,
    name: BRAND.name,
    url,
    description: SITE.defaultDescription,
    publisher: { '@id': `${url}/#organization` },
    inLanguage: SITE.language,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${url}/tools?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  const url = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path === '/' ? `${url}/` : `${url}${item.path}`,
    })),
  };
}

export function softwareApplicationSchema(tool: ToolIndexEntry) {
  const url = getSiteUrl();
  const pageUrl = `${url}/tools/${tool.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${pageUrl}#software`,
    name: tool.name,
    description: tool.seo.description,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    offers: {
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'USD',
    },
    url: pageUrl,
    isPartOf: { '@id': `${url}/#website` },
  };
}

export function faqPageSchema(faqs: ToolFaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.a,
      },
    })),
  };
}

export function techArticleSchema(article: {
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  dateModified: string;
}) {
  const url = getSiteUrl();
  const pageUrl = `${url}/guides/${article.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${pageUrl}#article`,
    headline: article.title,
    description: article.description,
    datePublished: article.datePublished,
    dateModified: article.dateModified,
    author: { '@type': 'Organization', name: BRAND.name },
    publisher: { '@id': `${url}/#organization` },
    mainEntityOfPage: pageUrl,
    url: pageUrl,
    inLanguage: SITE.language,
  };
}
