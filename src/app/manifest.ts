import type { MetadataRoute } from 'next';
import { BRAND } from '@/config/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} — Developer Toolkit`,
    short_name: BRAND.name,
    description: 'Fast, private, browser-based developer tools for web, mobile, AI and design work.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b1221',
    theme_color: '#0b1221',
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/icon',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
}
