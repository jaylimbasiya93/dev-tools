import type { ComponentType } from 'react';
import type { ToolComponentProps, ToolDefinition } from './types';
import { TOOLS_META } from './registry-meta';
import { detectSmartPaste } from './detectors';

type Loader = () => Promise<{ default: ComponentType<ToolComponentProps> }>;

const LOADER_MAP: Record<string, Loader> = {
  'json-formatter': () => import('@/features/tools/data/JsonFormatterTool'),
  'json-validator': () => import('@/features/tools/data/JsonFormatterTool'),
  'json-minifier': () => import('@/features/tools/data/JsonFormatterTool'),
  'json-to-typescript': () => import('@/features/tools/data/JsonToCodeTool'),
  'json-to-yaml': () => import('@/features/tools/data/FormatConverterTool'),
  'yaml-to-json': () => import('@/features/tools/data/FormatConverterTool'),
  'json-to-csv': () => import('@/features/tools/data/FormatConverterTool'),
  'csv-to-json': () => import('@/features/tools/data/FormatConverterTool'),
  'json-to-xml': () => import('@/features/tools/data/FormatConverterTool'),
  'xml-to-json': () => import('@/features/tools/data/FormatConverterTool'),
  'sql-formatter': () => import('@/features/tools/data/SqlFormatterTool'),
  'json-schema-builder': async () => ({
    default: (await import('@/features/tools/data/SchemaTools')).JsonSchemaBuilderTool,
  }),
  'database-schema-designer': async () => ({
    default: (await import('@/features/tools/data/SchemaTools')).DatabaseSchemaDesignerTool,
  }),
  'query-builder': async () => ({
    default: (await import('@/features/tools/data/SchemaTools')).QueryBuilderTool,
  }),

  'html-formatter': () => import('@/features/tools/web/HtmlFormatterTool'),
  'html-minifier': () => import('@/features/tools/web/HtmlFormatterTool'),
  'css-formatter': () => import('@/features/tools/web/CssFormatterTool'),
  'css-minifier': () => import('@/features/tools/web/CssFormatterTool'),
  'regex-tester': () => import('@/features/tools/web/RegexTesterTool'),
  'px-to-rem': () => import('@/features/tools/web/PxToRemTool'),
  'markdown-editor': () => import('@/features/tools/web/MarkdownEditorTool'),
  'markdown-to-html': () => import('@/features/tools/web/MarkdownEditorTool'),
  'html-to-markdown': () => import('@/features/tools/web/MarkdownEditorTool'),
  'svg-optimizer': () => import('@/features/tools/web/SvgOptimizerTool'),
  'svg-viewer': () => import('@/features/tools/web/SvgOptimizerTool'),
  'svg-to-jsx': () => import('@/features/tools/web/SvgOptimizerTool'),
  'gradient-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).GradientGeneratorTool,
  }),
  'box-shadow-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).BoxShadowGeneratorTool,
  }),
  'border-radius-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).BorderRadiusGeneratorTool,
  }),
  'flexbox-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).FlexboxGeneratorTool,
  }),
  'grid-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).GridGeneratorTool,
  }),
  'animation-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).AnimationGeneratorTool,
  }),
  'css-shape-generator': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).CssShapeGeneratorTool,
  }),
  'responsive-breakpoint-tester': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).ResponsiveBreakpointTesterTool,
  }),
  'screen-size-checker': async () => ({
    default: (await import('@/features/tools/web/CssGeneratorsTools')).ScreenSizeCheckerTool,
  }),

  'jwt-decoder': () => import('@/features/tools/api/JwtDecoderTool'),
  'api-playground': () => import('@/features/tools/api/ApiPlaygroundTool'),
  'curl-to-code': () => import('@/features/tools/api/CurlToCodeTool'),
  'cron-expression-generator': async () => ({
    default: (await import('@/features/tools/api/CronTimestampTools')).CronGeneratorTool,
  }),
  'unix-timestamp-converter': async () => ({
    default: (await import('@/features/tools/api/CronTimestampTools')).TimestampConverterTool,
  }),
  'graphql-query-builder': async () => ({
    default: (await import('@/features/tools/api/GraphqlOpenApiTools')).GraphqlTool,
  }),
  'openapi-viewer': async () => ({
    default: (await import('@/features/tools/api/GraphqlOpenApiTools')).OpenApiViewerTool,
  }),

  'uuid-generator': async () => ({
    default: (await import('@/features/tools/security/SecurityTools')).UuidGeneratorTool,
  }),
  'hash-generator': async () => ({
    default: (await import('@/features/tools/security/SecurityTools')).HashGeneratorTool,
  }),
  'password-generator': async () => ({
    default: (await import('@/features/tools/security/SecurityTools')).PasswordGeneratorTool,
  }),

  'base64-encode-decode': async () => ({
    default: (await import('@/features/tools/text/TextDiffEncodingTools')).Base64HubTool,
  }),
  'diff-checker': async () => ({
    default: (await import('@/features/tools/text/TextDiffEncodingTools')).DiffCheckerTool,
  }),

  'color-converter': async () => ({
    default: (await import('@/features/tools/design/DesignTools')).ColorConverterTool,
  }),
  'color-contrast-checker': async () => ({
    default: (await import('@/features/tools/design/DesignTools')).ColorConverterTool,
  }),
  'qr-code-generator': async () => ({
    default: (await import('@/features/tools/design/DesignTools')).QrCodeGeneratorTool,
  }),
  'image-compressor': async () => ({
    default: (await import('@/features/tools/design/DesignTools')).ImageCompressorTool,
  }),
  'image-to-base64': async () => ({
    default: (await import('@/features/tools/design/DesignTools')).ImageToBase64Tool,
  }),

  'token-counter': async () => ({
    default: (await import('@/features/tools/ai/AiCoreTools')).TokenCounterTool,
  }),
  'llm-cost-calculator': async () => ({
    default: (await import('@/features/tools/ai/AiCoreTools')).LlmCostCalculatorTool,
  }),

  'environment-variable-manager': () => import('@/features/tools/devops/EnvManagerTool'),
};

export const TOOLS: ToolDefinition[] = TOOLS_META.map((meta) => ({
  ...meta,
  component: LOADER_MAP[meta.slug] ?? (() => import('@/features/tools/data/JsonFormatterTool')),
  detect: (input: string) => {
    const m = detectSmartPaste(input).find((x) => x.slug === meta.slug);
    return m ? m.confidence : 0;
  },
}));

export function getToolLoader(slug: string): Loader | undefined {
  return LOADER_MAP[slug];
}

export function getAllToolLoaders(): Record<string, Loader> {
  return LOADER_MAP;
}
