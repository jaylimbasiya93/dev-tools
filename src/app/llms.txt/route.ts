import { NextResponse } from 'next/server';
import { getSiteUrl } from '@/config/site-url';
import { TOOLS_META } from '@/tools/registry-meta';
import { CATEGORIES } from '@/tools/categories';

export function GET() {
  const siteUrl = getSiteUrl();
  const lines = [
    '# NexaTools',
    '',
    '> Free, private, browser-based developer tools for web, mobile, AI and design work.',
    '> All local tools execute in client-side JavaScript/WebAssembly; network tools are clearly marked.',
    '',
    `Site: ${siteUrl}`,
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
    '## Categories',
    ...CATEGORIES.map((c) => `- ${c.name}: ${siteUrl}/categories/${c.id} — ${c.description}`),
    '',
    '## Tools',
    ...TOOLS_META.map(
      (t) =>
        `- [${t.name}](${siteUrl}/tools/${t.slug}): ${t.shortDescription}${t.uses_network ? ' (Uses network)' : ''}`,
    ),
  ];

  return new NextResponse(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
