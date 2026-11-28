import type { CategoryId, PlatformId } from './types';

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  iconName:
    | 'Braces'
    | 'Globe'
    | 'Network'
    | 'ShieldCheck'
    | 'FileText'
    | 'Smartphone'
    | 'TabletSmartphone'
    | 'Layers'
    | 'Sparkles'
    | 'Palette'
    | 'ServerCog';
  accentHue: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'data',
    name: 'JSON, Data & Formats',
    shortName: 'Data & JSON',
    description: 'Format, validate, diff, query and convert JSON, YAML, TOML, XML, CSV and SQL.',
    iconName: 'Braces',
    accentHue: 'mint',
  },
  {
    id: 'web',
    name: 'Web Development',
    shortName: 'Web Dev',
    description: 'HTML, CSS, JS/TS, Markdown, SVG, regex, meta tags, favicons and responsive helpers.',
    iconName: 'Globe',
    accentHue: 'cyan',
  },
  {
    id: 'api',
    name: 'API, Network & Backend',
    shortName: 'API & Network',
    description: 'REST client, cURL converter, JWT decoder, GraphQL, cron, timestamps and CIDR.',
    iconName: 'Network',
    accentHue: 'indigo',
  },
  {
    id: 'security',
    name: 'Security & Crypto',
    shortName: 'Security',
    description: 'Local hashes, passwords, bcrypt/argon2, AES/RSA encryption, TOTP, secrets and IDs.',
    iconName: 'ShieldCheck',
    accentHue: 'mint',
  },
  {
    id: 'text',
    name: 'Text, Encoding & Utilities',
    shortName: 'Text & Encoding',
    description: 'Base64/32/58/85, diff checker, text transforms, number bases, Unicode and Mermaid.',
    iconName: 'FileText',
    accentHue: 'amber',
  },
  {
    id: 'android',
    name: 'Android',
    shortName: 'Android',
    description: 'Adaptive icons, dp/sp/px, strings.xml, Material 3 themes, Vector Drawables and ADB.',
    iconName: 'Smartphone',
    accentHue: 'mint',
  },
  {
    id: 'ios',
    name: 'iOS',
    shortName: 'iOS',
    description: 'AppIcon.appiconset, pt/px, plists, color assets, Universal Links and provisioning.',
    iconName: 'TabletSmartphone',
    accentHue: 'cyan',
  },
  {
    id: 'crossplatform',
    name: 'Cross-Platform',
    shortName: 'Cross-Platform',
    description: 'Flutter, React Native and W3C design token converters.',
    iconName: 'Layers',
    accentHue: 'indigo',
  },
  {
    id: 'ai',
    name: 'AI & ML',
    shortName: 'AI & ML',
    description: 'Token counters, LLM cost calculator, prompts, tool schemas, RAG chunking and ML math.',
    iconName: 'Sparkles',
    accentHue: 'rose',
  },
  {
    id: 'design',
    name: 'Design',
    shortName: 'Design',
    description: 'OKLCH colors, WCAG/APCA contrast, palettes, type scales, image compression and QR.',
    iconName: 'Palette',
    accentHue: 'amber',
  },
  {
    id: 'devops',
    name: 'DevOps & Productivity',
    shortName: 'DevOps',
    description: 'Dockerfile, Kubernetes, GitHub Actions, .env manager, nginx, chmod, semver and SSH.',
    iconName: 'ServerCog',
    accentHue: 'cyan',
  },
];

export interface PlatformMeta {
  id: PlatformId;
  name: string;
  blurb: string;
}

export const PLATFORMS: PlatformMeta[] = [
  { id: 'web', name: 'Web', blurb: 'Format, validate, convert and debug the code and APIs you ship.' },
  { id: 'android', name: 'Android', blurb: 'Icons, resources, strings and logcat tools for Android and Compose.' },
  { id: 'ios', name: 'iOS', blurb: 'App icons, plists, color assets and Swift model generators.' },
  { id: 'flutter', name: 'Flutter', blurb: 'Dart models, ARB localization, ThemeData and combined icon packs.' },
  { id: 'react-native', name: 'React Native', blurb: 'StyleSheet conversion, Expo icon/splash assets and package helpers.' },
  { id: 'ai-ml', name: 'AI and ML', blurb: 'Tokens, costs, prompts, datasets and model memory estimates.' },
  { id: 'design', name: 'Design', blurb: 'Colors, gradients, type scales, images and mockups.' },
  { id: 'backend', name: 'DevOps & Backend', blurb: 'Config generators, env tools, APIs and quick references.' },
];

export function getCategory(id: CategoryId): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export function getPlatform(id: PlatformId): PlatformMeta | undefined {
  return PLATFORMS.find((p) => p.id === id);
}
