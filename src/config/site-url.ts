/**
 * Canonical site URL used for metadata, canonical links, sitemap, robots, and JSON-LD.
 * Uses NEXT_PUBLIC_SITE_URL so moving to a custom domain requires zero code changes.
 */
export const DEFAULT_SITE_URL = 'https://velomint.vercel.app';

export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.VITE_SITE_URL?.trim() ||
    DEFAULT_SITE_URL;
  return raw.replace(/\/+$/, '');
}

export function resolveSiteUrl(): string {
  return getSiteUrl();
}
