'use client';

import { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { optimize as optimizeSvg } from 'svgo/browser';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

type SvgExportFormat = 'svg' | 'jsx' | 'vue' | 'data-uri' | 'android-vector';

function svgToReactComponent(svg: string): string {
  const body = svg
    .replace(/xmlns="[^"]*"/g, '')
    .replace(/\bclass=/g, 'className=')
    .replace(/([a-z]+)-([a-z]+)=/g, (_, a: string, b: string) => `${a}${b.charAt(0).toUpperCase()}${b.slice(1)}=`)
    .replace(/\bstyle="([^"]*)"/g, (_, st: string) => {
      const pairs = st
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((decl) => {
          const i = decl.indexOf(':');
          if (i === -1) return null;
          const k = decl.slice(0, i).trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
          return `${k}: ${JSON.stringify(decl.slice(i + 1).trim())}`;
        })
        .filter(Boolean);
      return `style={{ ${pairs.join(', ')} }}`;
    })
    .trim();

  return `import type { SVGProps } from 'react';\n\nexport function Icon(props: SVGProps<SVGSVGElement>) {\n  return (\n    ${body.replace('<svg', '<svg {...props}')}\n  );\n}`;
}

function svgToAndroidVector(svg: string): string {
  const vb = svg.match(/viewBox=["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)["']/i);
  const w = vb?.[1] ?? '24';
  const h = vb?.[2] ?? '24';
  const paths = [...svg.matchAll(/<path([^>]*)>/gi)].map((m) => {
    const attrs = m[1];
    const d = attrs.match(/\bd=["']([^"']+)["']/i)?.[1] ?? '';
    const fill = attrs.match(/\bfill=["']([^"']+)["']/i)?.[1];
    const stroke = attrs.match(/\bstroke=["']([^"']+)["']/i)?.[1];
    const strokeWidth = attrs.match(/\bstroke-width=["']([^"']+)["']/i)?.[1];
    return `  <path\n    android:pathData="${d}"${fill && fill !== 'none' ? `\n    android:fillColor="${fill}"` : ''}${stroke && stroke !== 'none' ? `\n    android:strokeColor="${stroke}"` : ''}${strokeWidth ? `\n    android:strokeWidth="${strokeWidth}"` : ''}/>`;
  });
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android"\n  android:width="${w}dp"\n  android:height="${h}dp"\n  android:viewportWidth="${w}"\n  android:viewportHeight="${h}">\n${paths.join('\n')}\n</vector>`;
}

const OPTION_FIELDS = [
  { key: 'precision', label: 'Float precision', type: 'slider' as const, defaultValue: 2, min: 0, max: 6, step: 1 },
  { key: 'removeViewBox', label: 'Remove viewBox (not recommended for icons)', type: 'boolean' as const, defaultValue: false },
  { key: 'removeComments', label: 'Remove XML comments', type: 'boolean' as const, defaultValue: true },
  { key: 'convertColors', label: 'Minify colors', type: 'boolean' as const, defaultValue: true },
];

export default function SvgOptimizerTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ??
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2ee6a6" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>',
  );
  const [input, setInput] = useState(initialInput);
  const [exportFmt, setExportFmt] = useState<SvgExportFormat>(
    initialMode === 'jsx' ? 'jsx' : 'svg',
  );
  const [bg, setBg] = useState<'checker' | 'dark' | 'light'>('checker');
  const [zoom, setZoom] = useState(1);

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {
    precision: 2,
    removeViewBox: false,
    removeComments: true,
    convertColors: true,
  });

  const optimized = useMemo(() => {
    if (!input.trim()) return { data: '', error: '' };
    try {
      const plugins: unknown[] = [
        {
          name: 'preset-default',
          params: {
            overrides: {
              removeComments: options.removeComments,
              convertColors: options.convertColors,
            },
          },
        },
      ];
      if (options.removeViewBox) plugins.push('removeViewBox');
      const res = optimizeSvg(input, {
        multipass: true,
        floatPrecision: Number(options.precision),
        plugins: plugins as never,
      });
      return { data: res.data, error: '' };
    } catch (e) {
      return { data: '', error: e instanceof Error ? e.message : 'Invalid SVG' };
    }
  }, [input, options]);

  const output = useMemo(() => {
    const svg = optimized.data;
    if (!svg) return '';
    if (exportFmt === 'jsx') return svgToReactComponent(svg);
    if (exportFmt === 'vue') return `<template>\n  ${svg}\n</template>`;
    if (exportFmt === 'data-uri') return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    if (exportFmt === 'android-vector') return svgToAndroidVector(svg);
    return svg;
  }, [exportFmt, optimized.data]);

  const sanitizedPreview = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return DOMPurify.sanitize(optimized.data || input, { USE_PROFILES: { svg: true, svgFilters: true } });
  }, [optimized.data, input]);

  const problems: ToolProblem[] = optimized.error
    ? [{ line: 1, col: 1, severity: 'error', message: optimized.error }]
    : [];

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="SVG export target"
        value={exportFmt}
        onChange={setExportFmt}
        tabs={[
          { id: 'svg', label: 'Optimized SVG' },
          { id: 'jsx', label: 'React TSX' },
          { id: 'vue', label: 'Vue SFC' },
          { id: 'data-uri', label: 'Data URI' },
          { id: 'android-vector', label: 'Android Vector' },
        ]}
      />

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        optionFields={OPTION_FIELDS}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={output}
        problems={problems}
        stats={computeTextStats(output || input, null, !optimized.error, exportFmt === 'svg' ? input : undefined)}
        acceptFile=".svg,.xml"
        inputPane={
          <FileDrop onTextLoaded={(txt) => setInput(txt)}>
            <div className="space-y-3">
              <div>
                <span className="text-xs font-medium text-secondary block mb-1.5">SVG Source</span>
                <CodeEditor value={input} onChange={setInput} language="xml" problems={problems} minHeight={220} ariaLabel="SVG input" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-secondary">Sanitized Preview</span>
                  <div className="flex items-center gap-1">
                    {(['checker', 'dark', 'light'] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setBg(b)}
                        className={`px-2 py-0.5 rounded text-[11px] capitalize cursor-pointer ${
                          bg === b ? 'bg-[var(--surface-3)] text-foreground' : 'text-muted'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.25}
                      value={zoom}
                      aria-label="Zoom preview"
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="w-20 ml-2 accent-[var(--accent)]"
                    />
                  </div>
                </div>
                <div
                  className="h-44 rounded-[var(--radius-sm)] border border-[var(--border-default)] flex items-center justify-center overflow-hidden"
                  style={{
                    backgroundColor: bg === 'light' ? '#ffffff' : bg === 'dark' ? '#0b1221' : undefined,
                    backgroundImage:
                      bg === 'checker'
                        ? 'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)'
                        : undefined,
                    backgroundSize: bg === 'checker' ? '16px 16px' : undefined,
                    backgroundPosition: bg === 'checker' ? '0 0, 0 8px, 8px -8px, -8px 0px' : undefined,
                  }}
                >
                  <div style={{ transform: `scale(${zoom})` }} dangerouslySetInnerHTML={{ __html: sanitizedPreview }} />
                </div>
              </div>
            </div>
          </FileDrop>
        }
        outputPane={
          <OutputPanel
            value={output}
            language={exportFmt === 'jsx' ? 'typescript' : exportFmt === 'data-uri' ? 'plain' : 'xml'}
            filename={exportFmt === 'jsx' ? 'Icon.tsx' : exportFmt === 'vue' ? 'Icon.vue' : exportFmt === 'android-vector' ? 'ic_icon.xml' : 'optimized.svg'}
            label="Export Output"
            minHeight={360}
          />
        }
      />
    </div>
  );
}
