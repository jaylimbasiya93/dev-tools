import type { ComponentType } from 'react';
import type { z } from 'zod';

export type CategoryId =
  | 'data'
  | 'web'
  | 'api'
  | 'security'
  | 'text'
  | 'android'
  | 'ios'
  | 'crossplatform'
  | 'ai'
  | 'design'
  | 'devops';

export type PlatformId =
  | 'web'
  | 'android'
  | 'ios'
  | 'flutter'
  | 'react-native'
  | 'ai-ml'
  | 'backend'
  | 'design';

export interface Sample {
  id: string;
  label: string;
  description?: string;
  input: string;
  secondaryInput?: string;
  options?: Record<string, unknown>;
}

export interface ToolFaqItem {
  q: string;
  a: string;
}

export interface ToolSeoExample {
  input: string;
  output: string;
  explanation: string;
}

export interface ToolSeo {
  /** Title before " | NexaTools" (recommended <= 48 chars so total <= 60) */
  title: string;
  /** Meta description (<= 155 chars) */
  description: string;
  h1: string;
  intro: string;
  how: string[];
  features: string[];
  example: ToolSeoExample;
  faq: ToolFaqItem[];
  lastUpdated?: string;
}

export type OptionFieldType =
  | 'boolean'
  | 'select'
  | 'number'
  | 'slider'
  | 'text'
  | 'color'
  | 'radio'
  | 'multiselect';

export interface OptionFieldMeta {
  key: string;
  label: string;
  type: OptionFieldType;
  description?: string;
  defaultValue: unknown;
  options?: { label: string; value: string }[];
  min?: number;
  max?: number;
  step?: number;
  group?: string;
}

export type OptionSchema = z.ZodObject<Record<string, z.ZodTypeAny>>;

export interface ToolProblem {
  line: number;
  col: number;
  message: string;
  severity: 'error' | 'warning' | 'info';
  rule?: string;
  suggestion?: string;
}

export interface ToolDefinition {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  category: CategoryId;
  platforms: PlatformId[];
  keywords: string[];
  uses_network: boolean;
  networkNote?: string;
  sensitive?: boolean;
  popular?: boolean;
  isNew?: boolean;
  initialMode?: string;
  seo: ToolSeo;
  options?: OptionSchema;
  optionFields?: OptionFieldMeta[];
  samples: Sample[];
  related: string[];
  component: () => Promise<{ default: ComponentType<ToolComponentProps> }>;
  worker?: () => Worker;
  detect?: (input: string) => number;
}

export interface ToolComponentProps {
  toolId: string;
  slug: string;
  initialMode?: string;
  initialInput?: string;
}

/** Serializable lightweight metadata passed to client navigation, search, and static pages */
export type ToolIndexEntry = Omit<ToolDefinition, 'component' | 'worker' | 'options' | 'detect'>;

/** Ultra-compact navigation summary (omits long SEO guides and code samples from shared layouts) */
export type ToolNavEntry = Pick<
  ToolIndexEntry,
  | 'id'
  | 'slug'
  | 'name'
  | 'shortDescription'
  | 'category'
  | 'platforms'
  | 'keywords'
  | 'uses_network'
  | 'popular'
  | 'isNew'
>;
