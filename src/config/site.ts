import { BRAND } from './brand';

export const SITE = {
  ...BRAND,
  defaultTitle: `${BRAND.name} — ${BRAND.tagline}`,
  defaultDescription:
    'Fast, private, browser-based developer tools for web, mobile, AI and design work. Everything runs locally in your browser.',
  locale: 'en_US',
  language: 'en',
} as const;

export const NAV_LINKS = [
  { label: 'Tools', href: '/tools' },
  { label: 'Categories', href: '/categories' },
  { label: 'Pipelines', href: '/pipelines' },
  { label: 'Guides', href: '/guides' },
  { label: 'Settings', href: '/settings' },
] as const;

export const FOOTER_LINKS = {
  product: [
    { label: 'All Tools', href: '/tools' },
    { label: 'Categories', href: '/categories' },
    { label: 'Pipelines', href: '/pipelines' },
    { label: 'Guides', href: '/guides' },
    { label: 'Changelog', href: '/changelog' },
  ],
  company: [
    { label: 'About', href: '/about' },
    { label: 'Request a tool', href: '/contact' },
    { label: 'Settings', href: '/settings' },
  ],
  legal: [
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
  ],
} as const;
