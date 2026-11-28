'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { zipSync } from 'fflate';
import { Download } from 'lucide-react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { usePersistentOptions } from '@/hooks/usePersistentState';
import { downloadBlob } from '@/lib/download';

// 1. JS / TS FORMATTER & MINIFIER
export function JsTsFormatterTool({ toolId, slug }: ToolComponentProps) {
  const [input, setInput] = useState('export function greet(name: string): string {\n  return `Hello, ${name}!`;\n}\n');
  const [mode, setMode] = useState<'format' | 'minify'>('format');
  const [singleQuote, setSingleQuote] = useState(true);
  const [semi, setSemi] = useState(true);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const run = useCallback(async (src: string, m: 'format' | 'minify', sq: boolean, sc: boolean) => {
    if (!src.trim()) { setOutput(''); setError(''); return; }
    try {
      const [prettier, babel, tsPlugin, estree] = await Promise.all([
        import('prettier/standalone'),
        import('prettier/plugins/babel'),
        import('prettier/plugins/typescript'),
        import('prettier/plugins/estree'),
      ]);
      const formatted = await prettier.format(src, {
        parser: 'typescript',
        plugins: [babel.default, tsPlugin.default, estree.default] as unknown as import('prettier').Plugin[],
        singleQuote: sq,
        semi: sc,
        printWidth: m === 'minify' ? 1000 : 100,
      });
      setOutput(m === 'minify' ? formatted.replace(/\/\/.*$/gm, '').replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim() : formatted);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Syntax error');
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void run(input, mode, singleQuote, semi), 200);
    return () => clearTimeout(t);
  }, [input, mode, singleQuote, semi, run]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Tabs ariaLabel="JS/TS mode" value={mode} onChange={setMode} tabs={[{ id: 'format', label: 'Format (Prettier TS/JS)' }, { id: 'minify', label: 'Compact' }]} />
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={singleQuote} onChange={(e) => setSingleQuote(e.target.checked)} /> Single quotes</label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={semi} onChange={(e) => setSemi(e.target.checked)} /> Semicolons</label>
      </div>
      <ToolShell
        toolId={toolId}
        slug={slug}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={output}
        problems={error ? [{ line: 1, col: 1, severity: 'error', message: error }] : []}
        stats={computeTextStats(output, null, !error)}
        inputPane={<CodeEditor value={input} onChange={setInput} language="typescript" minHeight={340} ariaLabel="JS/TS input" />}
        outputPane={<OutputPanel value={output} language="typescript" filename="formatted.ts" minHeight={340} />}
      />
    </div>
  );
}

// 2. HTML ENTITIES & STRING ESCAPE HUB
export function StringEscapeTool({ toolId, slug }: ToolComponentProps) {
  const [input, setInput] = useState('<div class="hello">O\'Reilly & "Velomint" $100</div>');
  const [kind, setKind] = useState<'html' | 'url' | 'json' | 'regex' | 'sql' | 'shell'>('html');
  const [dir, setDir] = useState<'escape' | 'unescape'>('escape');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const output = useMemo(() => {
    if (!input) return '';
    if (kind === 'html') {
      if (dir === 'escape') {
        return input.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
      }
      return input.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
    }
    if (kind === 'url') {
      try { return dir === 'escape' ? encodeURIComponent(input) : decodeURIComponent(input); } catch { return 'Invalid URL encoding'; }
    }
    if (kind === 'json') {
      try { return dir === 'escape' ? JSON.stringify(input) : String(JSON.parse(input)); } catch { return 'Invalid JSON string'; }
    }
    if (kind === 'regex') {
      return dir === 'escape' ? input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : input.replace(/\\([.*+?^${}()|[\]\\])/g, '$1');
    }
    if (kind === 'sql') {
      return dir === 'escape' ? `'${input.replace(/'/g, "''")}'` : input.replace(/^'|'$/g, '').replace(/''/g, "'");
    }
    return dir === 'escape' ? `'${input.replace(/'/g, "'\\''")}'` : input;
  }, [input, kind, dir]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs ariaLabel="Direction" value={dir} onChange={setDir} tabs={[{ id: 'escape', label: 'Escape' }, { id: 'unescape', label: 'Unescape' }]} />
        <select aria-label="Escape target" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className="btn-secondary text-xs min-h-[32px]">
          <option value="html">HTML Entities</option>
          <option value="url">URL Component</option>
          <option value="json">JSON / JS String</option>
          <option value="regex">Regex Literal</option>
          <option value="sql">SQL String Literal</option>
          <option value="shell">POSIX Shell Single-Quote</option>
        </select>
      </div>
      <ToolShell
        toolId={toolId}
        slug={slug}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={output}
        stats={computeTextStats(output, null, true)}
        inputPane={<CodeEditor value={input} onChange={setInput} minHeight={300} ariaLabel="String input" />}
        outputPane={<OutputPanel value={output} minHeight={300} />}
      />
    </div>
  );
}

// 3. URL PARSER & QUERY / UTM BUILDER
export function UrlTool({ toolId, slug }: ToolComponentProps) {
  const [rawUrl, setRawUrl] = useState('https://velomint.vercel.app/tools/json-formatter?utm_source=github&utm_medium=readme#workspace');
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const parsed = useMemo(() => {
    try {
      const u = new URL(rawUrl.trim());
      if (utmSource) u.searchParams.set('utm_source', utmSource);
      if (utmMedium) u.searchParams.set('utm_medium', utmMedium);
      if (utmCampaign) u.searchParams.set('utm_campaign', utmCampaign);
      const params: Record<string, string> = {};
      u.searchParams.forEach((v, k) => { params[k] = v; });
      return {
        finalUrl: u.toString(),
        parts: { protocol: u.protocol, host: u.host, hostname: u.hostname, port: u.port || '(default)', pathname: u.pathname, hash: u.hash, queryParams: params },
        error: '',
      };
    } catch (e) {
      return { finalUrl: '', parts: null, error: e instanceof Error ? e.message : 'Invalid URL' };
    }
  }, [rawUrl, utmSource, utmMedium, utmCampaign]);

  const outJson = parsed.parts ? JSON.stringify({ url: parsed.finalUrl, ...parsed.parts }, null, 2) : '';

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={rawUrl}
      onInputChange={setRawUrl}
      output={parsed.finalUrl || outJson}
      problems={parsed.error ? [{ line: 1, col: 1, severity: 'error', message: parsed.error }] : []}
      stats={computeTextStats(parsed.finalUrl, null, !parsed.error)}
      inputPane={
        <div className="space-y-3 text-xs">
          <label className="space-y-1 block">
            <span className="font-medium block">URL</span>
            <input value={rawUrl} onChange={(e) => setRawUrl(e.target.value)} className="input-field font-mono text-xs" />
          </label>
          <div className="grid sm:grid-cols-3 gap-2">
            <input value={utmSource} onChange={(e) => setUtmSource(e.target.value)} placeholder="utm_source" className="input-field text-xs" />
            <input value={utmMedium} onChange={(e) => setUtmMedium(e.target.value)} placeholder="utm_medium" className="input-field text-xs" />
            <input value={utmCampaign} onChange={(e) => setUtmCampaign(e.target.value)} placeholder="utm_campaign" className="input-field text-xs" />
          </div>
          {parsed.parts && (
            <div className="surface-card p-3 space-y-1 font-mono text-[11px]">
              <p><span className="text-muted">Final URL:</span> <span className="text-accent break-all">{parsed.finalUrl}</span></p>
              <p><span className="text-muted">Host:</span> {parsed.parts.host}</p>
              <p><span className="text-muted">Path:</span> {parsed.parts.pathname}</p>
            </div>
          )}
        </div>
      }
      outputPane={<OutputPanel value={outJson} language="json" filename="url-parts.json" label="Parsed Components" minHeight={260} />}
    />
  );
}

// 4. META TAG GENERATOR & OG PREVIEW
export function MetaTagGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [title, setTitle] = useState('Velomint — Developer Tools That Stay Out of Your Way');
  const [desc, setDesc] = useState('Fast, private, browser-based tools for JSON, JWT, regex, CSS, mobile icons, and AI token math.');
  const [url, setUrl] = useState('https://velomint.vercel.app/');
  const [ogImage, setOgImage] = useState('https://velomint.vercel.app/opengraph-image');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const html = `<title>${title}</title>
<meta name="description" content="${desc}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${title}" />
<meta property="og:description" content="${desc}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${ogImage}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${title}" />
<meta name="twitter:description" content="${desc}" />
<meta name="twitter:image" content="${ogImage}" />`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={html}
      onInputChange={() => {}}
      output={html}
      stats={computeTextStats(html, null, true)}
      inputPane={
        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <div className="flex justify-between"><span>Title</span><span className={`font-mono ${title.length > 60 ? 'text-[var(--warning)]' : 'text-muted'}`}>{title.length}/60</span></div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="input-field text-xs" />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between"><span>Description</span><span className={`font-mono ${desc.length > 155 ? 'text-[var(--warning)]' : 'text-muted'}`}>{desc.length}/155</span></div>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} className="input-field text-xs" />
          </label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Canonical URL" className="input-field font-mono text-xs" />
          <input value={ogImage} onChange={(e) => setOgImage(e.target.value)} placeholder="OG PNG Image URL (1200x630)" className="input-field font-mono text-xs" />

          {/* Google Search & Social Card Previews */}
          <div className="surface-card p-3.5 space-y-1">
            <p className="text-[10px] font-mono uppercase text-muted">Google SERP Preview</p>
            <p className="text-[11px] text-muted truncate">{url}</p>
            <p className="text-sm font-medium text-[#60a5fa] truncate">{title}</p>
            <p className="text-xs text-secondary line-clamp-2">{desc}</p>
          </div>
        </div>
      }
      outputPane={<OutputPanel value={html} language="html" filename="meta-tags.html" label="HTML Meta Tags" minHeight={320} />}
    />
  );
}

// 5. FAVICON GENERATOR
export function FaviconGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [emojiOrText, setEmojiOrText] = useState('V');
  const [bg, setBg] = useState('#0b1221');
  const [fg, setFg] = useState('#2ee6a6');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const snippet = `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />\n<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />\n<link rel="manifest" href="/site.webmanifest" />`;

  const downloadFaviconPack = async () => {
    const sizes = [16, 32, 48, 180, 192, 512];
    const entries: Record<string, Uint8Array> = {};
    for (const s of sizes) {
      const canvas = document.createElement('canvas');
      canvas.width = s;
      canvas.height = s;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = fg;
      ctx.font = `bold ${Math.round(s * 0.58)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emojiOrText.slice(0, 2), s / 2, s / 2 + s * 0.04);
      const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), 'image/png'));
      const fname =
        s === 180 ? 'apple-touch-icon.png' : s >= 192 ? `android-chrome-${s}x${s}.png` : `favicon-${s}x${s}.png`;
      entries[fname] = new Uint8Array(await blob.arrayBuffer());
    }
    entries['site.webmanifest'] = new TextEncoder().encode(
      JSON.stringify(
        {
          name: 'App',
          icons: [
            { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
          ],
          theme_color: bg,
          background_color: bg,
          display: 'standalone',
        },
        null,
        2,
      ),
    );
    const zipped = zipSync(entries);
    downloadBlob(new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' }), 'favicons.zip');
  };

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={snippet}
      onInputChange={() => {}}
      output={snippet}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1"><span>Glyph / Emoji</span><input value={emojiOrText} onChange={(e) => setEmojiOrText(e.target.value)} maxLength={2} className="input-field text-center text-lg" /></label>
            <label className="space-y-1"><span>Background</span><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-10 w-full rounded bg-transparent cursor-pointer" /></label>
            <label className="space-y-1"><span>Foreground</span><input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="h-10 w-full rounded bg-transparent cursor-pointer" /></label>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl flex items-center justify-center text-3xl font-bold border border-[var(--border-default)]" style={{ backgroundColor: bg, color: fg }}>
              {emojiOrText.slice(0, 2)}
            </div>
            <button type="button" onClick={() => void downloadFaviconPack()} className="btn-primary text-xs">
              <Download className="w-3.5 h-3.5" /> Download PNG + Webmanifest ZIP
            </button>
          </div>
        </div>
      }
      outputPane={<OutputPanel value={snippet} language="html" filename="favicon-links.html" label="<head> Link Tags" minHeight={240} />}
    />
  );
}

// 6. CSP, ROBOTS & HTTP REFERENCE TOOLS
export function CspBuilderTool({ toolId, slug }: ToolComponentProps) {
  const [defaultSrc, setDefaultSrc] = useState("'self'");
  const [scriptSrc, setScriptSrc] = useState("'self'");
  const [styleSrc, setStyleSrc] = useState("'self' 'unsafe-inline'");
  const [imgSrc, setImgSrc] = useState("'self' data: https:");
  const [connectSrc, setConnectSrc] = useState("'self' https:");
  const [reportOnly, setReportOnly] = useState(false);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const policy = `default-src ${defaultSrc}; script-src ${scriptSrc}; style-src ${styleSrc}; img-src ${imgSrc}; connect-src ${connectSrc}; object-src 'none'; base-uri 'self';`;
  const headerLine = `${reportOnly ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy'}: ${policy}`;
  const problems: ToolProblem[] =
    scriptSrc.includes("'unsafe-eval'") || scriptSrc.includes('*')
      ? [{ line: 1, col: 1, severity: 'warning', message: 'script-src permits unsafe-eval or wildcard (*), weakening XSS protection.' }]
      : [];

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={headerLine}
      onInputChange={() => {}}
      output={headerLine}
      problems={problems}
      inputPane={
        <div className="space-y-2.5 text-xs">
          <label className="space-y-1 block"><span>default-src</span><input value={defaultSrc} onChange={(e) => setDefaultSrc(e.target.value)} className="input-field font-mono text-xs" /></label>
          <label className="space-y-1 block"><span>script-src</span><input value={scriptSrc} onChange={(e) => setScriptSrc(e.target.value)} className="input-field font-mono text-xs" /></label>
          <label className="space-y-1 block"><span>style-src</span><input value={styleSrc} onChange={(e) => setStyleSrc(e.target.value)} className="input-field font-mono text-xs" /></label>
          <label className="space-y-1 block"><span>img-src</span><input value={imgSrc} onChange={(e) => setImgSrc(e.target.value)} className="input-field font-mono text-xs" /></label>
          <label className="space-y-1 block"><span>connect-src</span><input value={connectSrc} onChange={(e) => setConnectSrc(e.target.value)} className="input-field font-mono text-xs" /></label>
          <label className="inline-flex items-center gap-2 cursor-pointer pt-1"><input type="checkbox" checked={reportOnly} onChange={(e) => setReportOnly(e.target.checked)} /> Report-Only mode</label>
        </div>
      }
      outputPane={<OutputPanel value={headerLine} language="plain" filename="csp-header.txt" label="CSP Header" minHeight={260} />}
    />
  );
}

const HTTP_STATUS_DATA: { code: number; name: string; usage: string }[] = [
  { code: 200, name: 'OK', usage: 'Standard success for GET/PUT/PATCH.' },
  { code: 201, name: 'Created', usage: 'Resource created via POST; return Location header.' },
  { code: 204, name: 'No Content', usage: 'Success with empty body (DELETE, save).' },
  { code: 301, name: 'Moved Permanently', usage: 'Permanent URL redirect (SEO equity passes).' },
  { code: 304, name: 'Not Modified', usage: 'Cached representation still valid via ETag/If-Modified-Since.' },
  { code: 308, name: 'Permanent Redirect', usage: 'Permanent redirect preserving HTTP method.' },
  { code: 400, name: 'Bad Request', usage: 'Malformed syntax or validation failure.' },
  { code: 401, name: 'Unauthorized', usage: 'Missing or invalid authentication credentials.' },
  { code: 403, name: 'Forbidden', usage: 'Authenticated, but lacks permission.' },
  { code: 404, name: 'Not Found', usage: 'Resource does not exist.' },
  { code: 409, name: 'Conflict', usage: 'State conflict such as duplicate email or stale ETag.' },
  { code: 422, name: 'Unprocessable Content', usage: 'Valid JSON syntax, failed semantic validation.' },
  { code: 429, name: 'Too Many Requests', usage: 'Rate limit exceeded; include Retry-After.' },
  { code: 500, name: 'Internal Server Error', usage: 'Unhandled server exception.' },
  { code: 502, name: 'Bad Gateway', usage: 'Invalid response from upstream service.' },
  { code: 503, name: 'Service Unavailable', usage: 'Overloaded or maintenance mode.' },
  { code: 504, name: 'Gateway Timeout', usage: 'Upstream did not respond in time.' },
];

export function HttpReferenceTool({ toolId, slug }: ToolComponentProps) {
  const [query, setQuery] = useState('');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});
  const filtered = HTTP_STATUS_DATA.filter(
    (s) => String(s.code).includes(query) || s.name.toLowerCase().includes(query.toLowerCase()) || s.usage.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={query}
      onInputChange={setQuery}
      singlePane={
        <div className="space-y-3 text-xs">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search status code or meaning (e.g. 429, conflict, redirect)..." className="input-field" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filtered.map((s) => (
              <div key={s.code} className="surface-card p-3 space-y-1">
                <p className="font-mono font-bold text-accent">{s.code} — {s.name}</p>
                <p className="text-muted leading-relaxed">{s.usage}</p>
              </div>
            ))}
          </div>
        </div>
      }
      inputPane={<div />}
    />
  );
}
