'use client';

import {
  Braces,
  Globe,
  Network,
  ShieldCheck,
  FileText,
  Smartphone,
  TabletSmartphone,
  Layers,
  Sparkles,
  Palette,
  ServerCog,
} from 'lucide-react';
import type { CategoryMeta } from '@/tools/categories';

const ICONS = {
  Braces,
  Globe,
  Network,
  ShieldCheck,
  FileText,
  Smartphone,
  TabletSmartphone,
  Layers,
  Sparkles,
  Palette,
  ServerCog,
} as const;

export function CategoryIcon({
  name,
  className = 'w-4 h-4',
}: {
  name: CategoryMeta['iconName'];
  className?: string;
}) {
  const Icon = ICONS[name] ?? Braces;
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}
