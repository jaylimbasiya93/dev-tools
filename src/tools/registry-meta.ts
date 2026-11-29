import type { CategoryId, PlatformId, ToolIndexEntry, ToolNavEntry } from './types';
import { P0_DATA_TOOLS } from './catalog/p0-data';
import { P0_WEB_TOOLS } from './catalog/p0-web';
import { P0_API_SECURITY_TOOLS } from './catalog/p0-api-security';
import { P0_DESIGN_AI_TEXT_TOOLS } from './catalog/p0-design-ai';
import { LEGACY_COMPAT_TOOLS } from './catalog/p0-compat';

export const TOOLS_META: ToolIndexEntry[] = [
  ...P0_DATA_TOOLS,
  ...P0_WEB_TOOLS,
  ...P0_API_SECURITY_TOOLS,
  ...P0_DESIGN_AI_TEXT_TOOLS,
  ...LEGACY_COMPAT_TOOLS,
];

export const TOOLS_NAV: ToolNavEntry[] = TOOLS_META.map((t) => ({
  id: t.id,
  slug: t.slug,
  name: t.name,
  shortDescription: t.shortDescription,
  category: t.category,
  platforms: t.platforms,
  keywords: t.keywords,
  uses_network: t.uses_network,
  popular: t.popular,
  isNew: t.isNew,
}));

export const TOOL_META_MAP: Record<string, ToolIndexEntry> = Object.fromEntries(
  TOOLS_META.map((t) => [t.slug, t]),
);

export function getToolMeta(slug: string): ToolIndexEntry | undefined {
  return TOOL_META_MAP[slug];
}

export function getToolsByCategory(category: CategoryId): ToolIndexEntry[] {
  return TOOLS_META.filter((t) => t.category === category);
}

export function getToolsByPlatform(platform: PlatformId): ToolIndexEntry[] {
  return TOOLS_META.filter((t) => t.platforms.includes(platform));
}

export function searchToolsMeta(query: string): ToolIndexEntry[] {
  const q = query.toLowerCase().trim();
  if (!q) return TOOLS_META;
  return TOOLS_META.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.shortDescription.toLowerCase().includes(q) ||
      t.slug.includes(q) ||
      t.keywords.some((k) => k.toLowerCase().includes(q)),
  );
}
