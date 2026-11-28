'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles, Search, Star, ShieldCheck, Wifi } from 'lucide-react';
import type { ToolIndexEntry } from '@/tools/types';
import { detectSmartPaste } from '@/tools/detectors';
import { setToolHandoff } from '@/lib/share-state';
import { useToolStore } from '@/stores/toolStore';

export function HomeSmartSearch({ tools }: { tools: ToolIndexEntry[] }) {
  const [value, setValue] = useState('');
  const router = useRouter();

  const smartMatches = useMemo(() => detectSmartPaste(value), [value]);
  const textMatches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    return tools
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.shortDescription.toLowerCase().includes(q) ||
          t.keywords.some((k) => k.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [tools, value]);

  const openWithInput = (slug: string) => {
    if (value.trim()) setToolHandoff(slug, value);
    router.push(`/tools/${slug}`);
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-muted absolute left-3.5 top-3.5" aria-hidden />
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          rows={2}
          aria-label="Search tools or paste input for Smart Paste"
          placeholder="Paste JSON, a JWT, cURL, a cron expression, a timestamp... we'll find the right tool."
          className="input-field pl-10 pr-20 py-2.5 text-sm font-mono resize-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => setValue('')}
            className="absolute right-3 top-2.5 text-xs text-muted hover:text-foreground cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {smartMatches.length > 0 && (
        <div className="surface-card p-3 space-y-2 border-[var(--accent-border)]">
          <p className="text-[11px] font-mono text-accent flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden />
            <span>Smart Paste detected — open directly with your input:</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {smartMatches.map((m) => (
              <button
                key={m.slug}
                type="button"
                onClick={() => openWithInput(m.slug)}
                className="btn-primary text-xs py-1.5"
              >
                <span>{m.name}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      )}

      {value.trim().length > 0 && smartMatches.length === 0 && textMatches.length > 0 && (
        <div className="surface-card p-2 grid gap-1.5 sm:grid-cols-2">
          {textMatches.map((t) => (
            <Link
              key={t.slug}
              href={`/tools/${t.slug}`}
              className="px-3 py-2 rounded hover:bg-[var(--surface-2)] flex items-center justify-between gap-2 text-xs"
            >
              <span className="font-medium text-foreground truncate">{t.name}</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function HomeLiveMiniPreviews() {
  const [jsonIn, setJsonIn] = useState('{"service":"velomint","local":true,"ports":[3000,443]}');
  const [b64In, setB64In] = useState('Ship sharper. Build faster.');
  const [jwtIn, setJwtIn] = useState('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzEiLCJyb2xlIjoiYWRtaW4ifQ.sig');

  const jsonFormatted = useMemo(() => {
    try {
      return JSON.stringify(JSON.parse(jsonIn), null, 2);
    } catch (e) {
      return e instanceof Error ? e.message : 'Invalid JSON';
    }
  }, [jsonIn]);

  const b64Out = useMemo(() => {
    try {
      const bytes = new TextEncoder().encode(b64In);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin);
    } catch {
      return '';
    }
  }, [b64In]);

  const jwtDecoded = useMemo(() => {
    try {
      const seg = jwtIn.split('.')[1];
      if (!seg) return 'Paste 3-part JWT';
      const pad = seg.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(seg.length / 4) * 4, '=');
      return JSON.stringify(JSON.parse(atob(pad)), null, 2);
    } catch {
      return 'Invalid JWT payload';
    }
  }, [jwtIn]);

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <div className="surface-card p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <Link href="/tools/json-formatter" className="font-semibold text-foreground hover:text-accent">
            JSON Formatter
          </Link>
          <span className="font-mono text-[10px] text-accent">Live</span>
        </div>
        <input
          value={jsonIn}
          onChange={(e) => setJsonIn(e.target.value)}
          aria-label="Mini JSON input"
          className="input-field py-1 font-mono text-[11px] min-h-[30px]"
        />
        <pre className="rounded bg-[var(--surface-0)] border border-[var(--border-subtle)] p-2 font-mono text-[11px] text-secondary h-24 overflow-auto">
          {jsonFormatted}
        </pre>
      </div>

      <div className="surface-card p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <Link href="/tools/jwt-decoder" className="font-semibold text-foreground hover:text-accent">
            JWT Decoder
          </Link>
          <span className="font-mono text-[10px] text-accent">Live</span>
        </div>
        <input
          value={jwtIn}
          onChange={(e) => setJwtIn(e.target.value)}
          aria-label="Mini JWT input"
          className="input-field py-1 font-mono text-[11px] min-h-[30px]"
        />
        <pre className="rounded bg-[var(--surface-0)] border border-[var(--border-subtle)] p-2 font-mono text-[11px] text-secondary h-24 overflow-auto">
          {jwtDecoded}
        </pre>
      </div>

      <div className="surface-card p-3.5 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <Link href="/tools/base64-encode-decode" className="font-semibold text-foreground hover:text-accent">
            Base64 Encoder
          </Link>
          <span className="font-mono text-[10px] text-accent">Live</span>
        </div>
        <input
          value={b64In}
          onChange={(e) => setB64In(e.target.value)}
          aria-label="Mini Base64 input"
          className="input-field py-1 font-mono text-[11px] min-h-[30px]"
        />
        <pre className="rounded bg-[var(--surface-0)] border border-[var(--border-subtle)] p-2 font-mono text-[11px] text-secondary h-24 overflow-auto break-all whitespace-pre-wrap">
          {b64Out}
        </pre>
      </div>
    </div>
  );
}

export function HomePersonalSections({ tools }: { tools: ToolIndexEntry[] }) {
  const recent = useToolStore((s) => s.recent);
  const favorites = useToolStore((s) => s.favorites);

  const recentTools = useMemo(
    () => recent.slice(0, 4).map((slug) => tools.find((t) => t.slug === slug)).filter(Boolean) as ToolIndexEntry[],
    [recent, tools],
  );
  const favTools = useMemo(
    () => favorites.slice(0, 4).map((slug) => tools.find((t) => t.slug === slug)).filter(Boolean) as ToolIndexEntry[],
    [favorites, tools],
  );

  if (recentTools.length === 0 && favTools.length === 0) return null;

  return (
    <div className="space-y-8">
      {recentTools.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">Recently used</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentTools.map((t) => <ToolSummaryCard key={t.slug} tool={t} />)}
          </div>
        </section>
      )}
      {favTools.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">Favorites</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {favTools.map((t) => <ToolSummaryCard key={t.slug} tool={t} />)}
          </div>
        </section>
      )}
    </div>
  );
}

export function ToolSummaryCard({ tool }: { tool: ToolIndexEntry }) {
  const favorites = useToolStore((s) => s.favorites);
  const toggleFavorite = useToolStore((s) => s.toggleFavorite);
  const isFav = favorites.includes(tool.slug);

  return (
    <article className="surface-card surface-card-hover p-4 flex flex-col justify-between gap-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="badge text-[10px]">{tool.category}</span>
          <button
            type="button"
            onClick={() => toggleFavorite(tool.slug)}
            aria-label={isFav ? `Remove ${tool.name} from favorites` : `Favorite ${tool.name}`}
            className="text-muted hover:text-[var(--warning)] p-0.5 cursor-pointer"
          >
            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-[var(--warning)] text-[var(--warning)]' : ''}`} aria-hidden />
          </button>
        </div>
        <Link href={`/tools/${tool.slug}`} className="block group">
          <h3 className="text-sm font-semibold text-foreground group-hover:text-accent transition-colors">
            {tool.name}
          </h3>
          <p className="text-xs text-muted mt-1 line-clamp-2 leading-relaxed">{tool.shortDescription}</p>
        </Link>
      </div>
      <div className="flex items-center justify-between text-[11px] font-mono text-muted pt-2 border-t border-[var(--border-subtle)]">
        <span className="inline-flex items-center gap-1">
          {tool.uses_network ? (
            <><Wifi className="w-3 h-3 text-[var(--warning)]" aria-hidden /> Uses network</>
          ) : (
            <><ShieldCheck className="w-3 h-3 text-accent" aria-hidden /> Local</>
          )}
        </span>
        <Link href={`/tools/${tool.slug}`} className="text-accent hover:underline">
          Open →
        </Link>
      </div>
    </article>
  );
}
