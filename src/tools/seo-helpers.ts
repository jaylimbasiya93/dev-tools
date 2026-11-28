import type { ToolFaqItem, ToolSeo, ToolSeoExample } from './types';

export function makeToolSeo(input: {
  title: string;
  description: string;
  h1: string;
  intro: string;
  how: string[];
  features: string[];
  example: ToolSeoExample;
  faq: ToolFaqItem[];
  lastUpdated?: string;
}): ToolSeo {
  return {
    lastUpdated: '2026-11-28',
    ...input,
  };
}
