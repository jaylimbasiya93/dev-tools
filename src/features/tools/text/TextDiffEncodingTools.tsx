'use client';

import { useMemo, useState } from 'react';
import * as Diff from 'diff';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

// 1. BASE64 & ENCODING HUB
type EncodingFmt = 'base64' | 'base64url' | 'base32' | 'base58' | 'hex' | 'binary' | 'url' | 'html' | 'unicode' | 'rot13' | 'morse';

const BASE32_ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE58_ALPHA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---',
  '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.', ' ': '/',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));

export function bytesToBase64(bytes: Uint8Array, urlSafe = false): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin);
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

export function base64ToBytes(b64: string): Uint8Array {
  const norm = b64.trim().replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.trim().length / 4) * 4, '=');
  const bin = atob(norm);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let val = 0;
  let out = '';
  for (const b of bytes) {
    val = (val << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHA[(val >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHA[(val << (5 - bits)) & 31];
  while (out.length % 8 !== 0) out += '=';
  return out;
}

function decodeBase32(str: string): Uint8Array {
  const clean = str.trim().toUpperCase().replace(/=+$/, '');
  let bits = 0;
  let val = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHA.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid Base32 character "${ch}"`);
    val = (val << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((val >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function encodeBase58(bytes: Uint8Array): string {
  let num = 0n;
  for (const b of bytes) num = (num << 8n) + BigInt(b);
  let out = '';
  while (num > 0n) {
    out = BASE58_ALPHA[Number(num % 58n)] + out;
    num /= 58n;
  }
  for (const b of bytes) {
    if (b === 0) out = '1' + out;
    else break;
  }
  return out || '';
}

function decodeBase58(str: string): Uint8Array {
  let num = 0n;
  for (const ch of str.trim()) {
    const idx = BASE58_ALPHA.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid Base58 character "${ch}"`);
    num = num * 58n + BigInt(idx);
  }
  const bytes: number[] = [];
  while (num > 0n) {
    bytes.unshift(Number(num & 0xffn));
    num >>= 8n;
  }
  for (const ch of str.trim()) {
    if (ch === '1') bytes.unshift(0);
    else break;
  }
  return new Uint8Array(bytes);
}

export function encodeDecodeTransform(
  input: string,
  fmt: EncodingFmt,
  dir: 'encode' | 'decode',
): { output: string; error?: string } {
  if (!input) return { output: '' };
  try {
    const enc = new TextEncoder();
    const dec = new TextDecoder('utf-8', { fatal: true });
    if (fmt === 'base64' || fmt === 'base64url') {
      if (dir === 'encode') return { output: bytesToBase64(enc.encode(input), fmt === 'base64url') };
      return { output: dec.decode(base64ToBytes(input)) };
    }
    if (fmt === 'base32') {
      return { output: dir === 'encode' ? encodeBase32(enc.encode(input)) : dec.decode(decodeBase32(input)) };
    }
    if (fmt === 'base58') {
      return { output: dir === 'encode' ? encodeBase58(enc.encode(input)) : dec.decode(decodeBase58(input)) };
    }
    if (fmt === 'hex') {
      if (dir === 'encode') return { output: [...enc.encode(input)].map((b) => b.toString(16).padStart(2, '0')).join(' ') };
      const clean = input.replace(/[^0-9a-fA-F]/g, '');
      const bytes = new Uint8Array(clean.match(/.{1,2}/g)?.map((h) => parseInt(h, 16)) ?? []);
      return { output: dec.decode(bytes) };
    }
    if (fmt === 'binary') {
      if (dir === 'encode') return { output: [...enc.encode(input)].map((b) => b.toString(2).padStart(8, '0')).join(' ') };
      const parts = input.trim().split(/\s+/);
      return { output: dec.decode(new Uint8Array(parts.map((p) => parseInt(p, 2)))) };
    }
    if (fmt === 'url') {
      return { output: dir === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input) };
    }
    if (fmt === 'html') {
      if (dir === 'encode') {
        return {
          output: input
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;'),
        };
      }
      const map: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
      return {
        output: input.replace(/&(amp|lt|gt|quot|apos|#39);|#x([0-9a-f]+);|&#(\d+);/gi, (m, _n, hex, decN) => {
          if (hex) return String.fromCodePoint(parseInt(hex, 16));
          if (decN) return String.fromCodePoint(parseInt(decN, 10));
          return map[m.toLowerCase()] ?? m;
        }),
      };
    }
    if (fmt === 'unicode') {
      if (dir === 'encode') return { output: [...input].map((c) => `\\u{${c.codePointAt(0)!.toString(16)}}`).join('') };
      return { output: input.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (_, a, b) => String.fromCodePoint(parseInt(a || b, 16))) };
    }
    if (fmt === 'rot13') {
      return {
        output: input.replace(/[a-zA-Z]/g, (c) => {
          const base = c <= 'Z' ? 65 : 97;
          return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
        }),
      };
    }
    if (fmt === 'morse') {
      if (dir === 'encode') {
        return { output: [...input.toUpperCase()].map((c) => MORSE_MAP[c] ?? c).join(' ') };
      }
      return { output: input.trim().split(/\s+/).map((tok) => MORSE_REV[tok] ?? tok).join('') };
    }
    return { output: '' };
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : 'Encoding/decoding failed' };
  }
}

export function Base64HubTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? 'NexaTools — Ship sharper. 🚀');
  const [input, setInput] = useState(initialInput);
  const [fmt, setFmt] = useState<EncodingFmt>('base64');
  const [dir, setDir] = useState<'encode' | 'decode'>('encode');
  const [fileDataUri, setFileDataUri] = useState('');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const result = useMemo(() => encodeDecodeTransform(input, fmt, dir), [input, fmt, dir]);
  const output = fileDataUri || result.output;

  const handleFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setFileDataUri(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          ariaLabel="Direction"
          value={dir}
          onChange={(d) => { setFileDataUri(''); setDir(d); }}
          tabs={[{ id: 'encode', label: 'Encode' }, { id: 'decode', label: 'Decode' }]}
        />
        <select
          aria-label="Encoding format"
          value={fmt}
          onChange={(e) => { setFileDataUri(''); setFmt(e.target.value as EncodingFmt); }}
          className="btn-secondary text-xs min-h-[32px]"
        >
          <option value="base64">Base64 (UTF-8)</option>
          <option value="base64url">Base64URL</option>
          <option value="base32">Base32</option>
          <option value="base58">Base58</option>
          <option value="hex">Hexadecimal</option>
          <option value="binary">Binary (8-bit)</option>
          <option value="url">URL Percent</option>
          <option value="html">HTML Entities</option>
          <option value="unicode">Unicode Escapes</option>
          <option value="rot13">ROT13</option>
          <option value="morse">Morse Code</option>
        </select>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={(v) => { setFileDataUri(''); setInput(v); }}
        output={output}
        onSwap={() => {
          if (result.output && !result.error) {
            setInput(result.output);
            setDir((d) => (d === 'encode' ? 'decode' : 'encode'));
          }
        }}
        problems={result.error ? [{ line: 1, col: 1, severity: 'error', message: result.error }] : []}
        stats={computeTextStats(output, null, !result.error)}
        inputPane={
          <div className="space-y-3">
            <CodeEditor value={input} onChange={(v) => { setFileDataUri(''); setInput(v); }} language="plain" minHeight={240} ariaLabel="Input text" />
            <FileDrop onFilesLoaded={(files) => void handleFile(files)} />
          </div>
        }
        outputPane={
          <OutputPanel value={output} language="plain" filename="encoded.txt" label="Output" minHeight={300} />
        }
      />
    </div>
  );
}

// 2. DIFF CHECKER
function sortJsonObj(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortJsonObj);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val as object).sort()) {
      out[k] = sortJsonObj((val as Record<string, unknown>)[k]);
    }
    return out;
  }
  return val;
}

export function DiffCheckerTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const [left, setLeft] = useState(meta?.samples[0]?.input ?? 'PORT=3000\nLOG_LEVEL=info');
  const [right, setRight] = useState(meta?.samples[0]?.secondaryInput ?? 'PORT=8080\nLOG_LEVEL=debug');
  const [view, setView] = useState<'side' | 'inline' | 'patch'>('side');
  const [mode, setMode] = useState<'lines' | 'words' | 'chars' | 'json'>('lines');
  const [ignoreWs, setIgnoreWs] = useState(false);
  const [ignoreCase, setIgnoreCase] = useState(false);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const prepared = useMemo(() => {
    let a = left;
    let b = right;
    if (mode === 'json') {
      try {
        a = JSON.stringify(sortJsonObj(JSON.parse(left)), null, 2);
        b = JSON.stringify(sortJsonObj(JSON.parse(right)), null, 2);
      } catch {
        /* fallback to text */
      }
    }
    if (ignoreCase) {
      a = a.toLowerCase();
      b = b.toLowerCase();
    }
    return { a, b };
  }, [left, right, mode, ignoreCase]);

  const parts = useMemo(() => {
    if (mode === 'chars') return Diff.diffChars(prepared.a, prepared.b);
    if (mode === 'words') return Diff.diffWords(prepared.a, prepared.b);
    return Diff.diffLines(prepared.a, prepared.b, { ignoreWhitespace: ignoreWs });
  }, [prepared, mode, ignoreWs]);

  const patchText = useMemo(
    () => Diff.createTwoFilesPatch('original.txt', 'modified.txt', prepared.a, prepared.b),
    [prepared],
  );

  const summary = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const p of parts) {
      if (p.added) added += p.count ?? 1;
      if (p.removed) removed += p.count ?? 1;
    }
    return { added, removed };
  }, [parts]);

  const problems: ToolProblem[] = [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs
            ariaLabel="Diff view"
            value={view}
            onChange={setView}
            tabs={[
              { id: 'side', label: 'Side by Side' },
              { id: 'inline', label: 'Inline' },
              { id: 'patch', label: 'Unified Patch' },
            ]}
          />
          <select aria-label="Diff granularity" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="btn-secondary text-xs min-h-[32px]">
            <option value="lines">Lines</option>
            <option value="words">Words</option>
            <option value="chars">Characters</option>
            <option value="json">Semantic JSON</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={ignoreWs} onChange={(e) => setIgnoreWs(e.target.checked)} /> Ignore whitespace</label>
          <label className="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} /> Ignore case</label>
          <span className="font-mono text-[var(--success)]">+{summary.added}</span>
          <span className="font-mono text-[var(--danger)]">-{summary.removed}</span>
        </div>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={left}
        onInputChange={setLeft}
        secondaryInput={right}
        onSecondaryInputChange={setRight}
        output={patchText}
        problems={problems}
        stats={computeTextStats(patchText, null, true)}
        singlePane={
          <div className="space-y-3">
            <div className="grid lg:grid-cols-2 gap-3">
              <FileDrop onTextLoaded={setLeft}>
                <div className="space-y-1">
                  <span className="text-xs font-medium text-secondary block">Original</span>
                  <CodeEditor value={left} onChange={setLeft} language={mode === 'json' ? 'json' : 'plain'} minHeight={220} ariaLabel="Original text" />
                </div>
              </FileDrop>
              <FileDrop onTextLoaded={setRight}>
                <div className="space-y-1">
                  <span className="text-xs font-medium text-secondary block">Modified</span>
                  <CodeEditor value={right} onChange={setRight} language={mode === 'json' ? 'json' : 'plain'} minHeight={220} ariaLabel="Modified text" />
                </div>
              </FileDrop>
            </div>

            {view === 'patch' ? (
              <OutputPanel value={patchText} language="plain" filename="changes.patch" label="Unified Diff (.patch)" minHeight={220} />
            ) : view === 'inline' ? (
              <pre className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 font-mono text-xs overflow-auto max-h-80 whitespace-pre-wrap">
                {parts.map((p, i) => (
                  <span
                    key={i}
                    className={
                      p.added
                        ? 'bg-[var(--success)]/15 text-[var(--success)]'
                        : p.removed
                          ? 'bg-[var(--danger)]/15 text-[var(--danger)] line-through'
                          : 'text-secondary'
                    }
                  >
                    {p.value}
                  </span>
                ))}
              </pre>
            ) : (
              <div className="grid lg:grid-cols-2 gap-2 font-mono text-xs">
                <pre className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 overflow-auto max-h-80 whitespace-pre-wrap">
                  {parts
                    .filter((p) => !p.added)
                    .map((p, i) => (
                      <span key={i} className={p.removed ? 'bg-[var(--danger)]/15 text-[var(--danger)] block' : 'text-secondary'}>
                        {p.value}
                      </span>
                    ))}
                </pre>
                <pre className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 overflow-auto max-h-80 whitespace-pre-wrap">
                  {parts
                    .filter((p) => !p.removed)
                    .map((p, i) => (
                      <span key={i} className={p.added ? 'bg-[var(--success)]/15 text-[var(--success)] block' : 'text-secondary'}>
                        {p.value}
                      </span>
                    ))}
                </pre>
              </div>
            )}
          </div>
        }
        inputPane={<div />}
      />
    </div>
  );
}
