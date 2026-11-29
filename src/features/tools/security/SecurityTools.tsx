'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { v1 as uuidv1, v3 as uuidv3, v4 as uuidv4, v5 as uuidv5, validate as validateUuid, version as uuidVersion } from 'uuid';
import { ulid, decodeTime as decodeUlidTime } from 'ulid';
import { customAlphabet } from 'nanoid';
import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as zxcvbnCommon from '@zxcvbn-ts/language-common';
import * as zxcvbnEn from '@zxcvbn-ts/language-en';
import { RefreshCw, Check, X } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const zxcvbnChecker = new ZxcvbnFactory({
  translations: zxcvbnEn.translations,
  graphs: zxcvbnCommon.adjacencyGraphs,
  dictionary: { ...zxcvbnCommon.dictionary, ...zxcvbnEn.dictionary },
});

// 1. UUID & ID GENERATOR (v1, v3, v4, v5, v6, v7, nil, max, ULID, NanoID, KSUID, CUID2-style, Snowflake, ObjectId)
function generateUuidV7(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const ts = BigInt(Date.now());
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function generateUuidV6(): string {
  // Ordered v1 layout
  const v1 = uuidv1().replace(/-/g, '');
  const timeLow = v1.slice(0, 8);
  const timeMid = v1.slice(8, 12);
  const timeHi = v1.slice(13, 16);
  const rest = v1.slice(16);
  const reordered = `${timeHi}${timeMid}${timeLow.slice(0, 4)}6${timeLow.slice(4)}`.slice(0, 16) + rest;
  return `${reordered.slice(0, 8)}-${reordered.slice(8, 12)}-${reordered.slice(12, 16)}-${reordered.slice(16, 20)}-${reordered.slice(20)}`;
}

function generateObjectId(): string {
  const sec = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const rand = new Uint8Array(8);
  crypto.getRandomValues(rand);
  return sec + [...rand].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function generateKsuid(): string {
  const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const EPOCH = 1400000000;
  const ts = Math.max(0, Math.floor(Date.now() / 1000) - EPOCH);
  const payload = new Uint8Array(20);
  payload[0] = (ts >>> 24) & 0xff;
  payload[1] = (ts >>> 16) & 0xff;
  payload[2] = (ts >>> 8) & 0xff;
  payload[3] = ts & 0xff;
  crypto.getRandomValues(payload.subarray(4));
  let val = 0n;
  for (const b of payload) val = (val << 8n) + BigInt(b);
  let out = '';
  for (let i = 0; i < 27; i++) {
    out = BASE62[Number(val % 62n)] + out;
    val /= 62n;
  }
  return out;
}

function generateSnowflake(): string {
  const EPOCH = 1700000000000n;
  const ts = BigInt(Date.now()) - EPOCH;
  const rnd = new Uint16Array(1);
  crypto.getRandomValues(rnd);
  const id = (ts << 22n) | (BigInt(rnd[0] & 0x3ff) << 12n) | BigInt(rnd[0] & 0xfff);
  return id.toString();
}

export function UuidGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const [tab, setTab] = useState<'generate' | 'inspect'>('generate');
  const [idType, setIdType] = useState<'v4' | 'v7' | 'v1' | 'v6' | 'v3' | 'v5' | 'nil' | 'max' | 'ulid' | 'nanoid' | 'ksuid' | 'objectid' | 'snowflake'>('v7');
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [braces, setBraces] = useState(false);
  const [outFormat, setOutFormat] = useState<'lines' | 'json' | 'sql'>('lines');
  const [nsName, setNsName] = useState('https://nexatools.site');
  const [nanoidSize, setNanoidSize] = useState(21);
  const [seedTick, setSeedTick] = useState(0);
  const [inspectInput, setInspectInput] = useState(meta?.samples[0]?.input ?? '0193748a-4e20-7b12-9c34-8a1f2e4b0101');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const ids = useMemo(() => {
    void seedTick;
    const safeCount = Math.min(10_000, Math.max(1, count));
    const nano = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-', Math.min(64, Math.max(4, nanoidSize)));
    const DNS_NS = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
    return Array.from({ length: safeCount }, (_, i) => {
      let id = '';
      switch (idType) {
        case 'v1': id = uuidv1(); break;
        case 'v3': id = uuidv3(`${nsName}#${i}`, DNS_NS); break;
        case 'v4': id = uuidv4(); break;
        case 'v5': id = uuidv5(`${nsName}#${i}`, DNS_NS); break;
        case 'v6': id = generateUuidV6(); break;
        case 'v7': id = generateUuidV7(); break;
        case 'nil': id = '00000000-0000-0000-0000-000000000000'; break;
        case 'max': id = 'ffffffff-ffff-ffff-ffff-ffffffffffff'; break;
        case 'ulid': id = ulid(); break;
        case 'nanoid': id = nano(); break;
        case 'ksuid': id = generateKsuid(); break;
        case 'objectid': id = generateObjectId(); break;
        case 'snowflake': id = generateSnowflake(); break;
      }
      if (noHyphens) id = id.replace(/-/g, '');
      if (uppercase) id = id.toUpperCase();
      if (braces) id = `{${id}}`;
      return id;
    });
  }, [idType, count, uppercase, noHyphens, braces, nsName, nanoidSize, seedTick]);

  const output = useMemo(() => {
    if (outFormat === 'json') return JSON.stringify(ids, null, 2);
    if (outFormat === 'sql') return `(${ids.map((x) => `'${x}'`).join(', ')})`;
    return ids.join('\n');
  }, [ids, outFormat]);

  const inspected = useMemo(() => {
    const raw = inspectInput.trim().replace(/^\{|\}$/g, '');
    if (!raw) return null;
    if (validateUuid(raw)) {
      const ver = uuidVersion(raw);
      let timestamp: string | undefined;
      if (ver === 7) {
        const hex = raw.replace(/-/g, '').slice(0, 12);
        const ms = parseInt(hex, 16);
        timestamp = new Date(ms).toISOString();
      }
      return { valid: true, kind: `UUID v${ver}`, timestamp };
    }
    if (/^[0-9A-HJKMNP-TV-Z]{26}$/.test(raw)) {
      try {
        return { valid: true, kind: 'ULID', timestamp: new Date(decodeUlidTime(raw)).toISOString() };
      } catch {
        return { valid: false, kind: 'Invalid ULID' };
      }
    }
    if (/^[0-9a-f]{24}$/i.test(raw)) {
      const sec = parseInt(raw.slice(0, 8), 16);
      return { valid: true, kind: 'MongoDB ObjectId', timestamp: new Date(sec * 1000).toISOString() };
    }
    return { valid: false, kind: 'Unknown ID format' };
  }, [inspectInput]);

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="ID Generator mode"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'generate', label: 'Generate IDs' },
          { id: 'inspect', label: 'Validate & Decode' },
        ]}
      />

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={tab === 'generate' ? output : inspectInput}
        onInputChange={tab === 'generate' ? () => {} : setInspectInput}
        output={output}
        primaryActions={
          tab === 'generate' ? (
            <button type="button" onClick={() => setSeedTick((t) => t + 1)} className="btn-primary text-xs min-h-[34px]">
              <RefreshCw className="w-3.5 h-3.5" aria-hidden />
              <span>Generate</span>
            </button>
          ) : undefined
        }
        stats={computeTextStats(output, null, true)}
        inputPane={
          tab === 'generate' ? (
            <div className="space-y-3 text-xs">
              <div className="grid sm:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="font-medium block">ID Format</span>
                  <select value={idType} onChange={(e) => setIdType(e.target.value as typeof idType)} className="input-field py-1.5 text-xs">
                    <option value="v7">UUID v7 (sortable)</option>
                    <option value="v4">UUID v4 (random)</option>
                    <option value="v6">UUID v6 (ordered v1)</option>
                    <option value="v1">UUID v1 (time-based)</option>
                    <option value="v5">UUID v5 (SHA-1 name)</option>
                    <option value="v3">UUID v3 (MD5 name)</option>
                    <option value="ulid">ULID (26 chars)</option>
                    <option value="nanoid">NanoID</option>
                    <option value="ksuid">KSUID (27 chars)</option>
                    <option value="objectid">Mongo ObjectId</option>
                    <option value="snowflake">Snowflake 64-bit</option>
                    <option value="nil">Nil UUID</option>
                    <option value="max">Max UUID</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium block">Count (1–10,000)</span>
                  <input type="number" min={1} max={10000} value={count} onChange={(e) => setCount(+e.target.value || 1)} className="input-field py-1.5 text-xs font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium block">Output Style</span>
                  <select value={outFormat} onChange={(e) => setOutFormat(e.target.value as typeof outFormat)} className="input-field py-1.5 text-xs">
                    <option value="lines">One per line</option>
                    <option value="json">JSON Array</option>
                    <option value="sql">SQL IN (...) List</option>
                  </select>
                </label>
              </div>

              {(idType === 'v3' || idType === 'v5') && (
                <label className="block space-y-1">
                  <span>Namespace / Seed string</span>
                  <input value={nsName} onChange={(e) => setNsName(e.target.value)} className="input-field font-mono text-xs" />
                </label>
              )}

              {idType === 'nanoid' && (
                <label className="block space-y-1">
                  <span>NanoID Length ({nanoidSize})</span>
                  <input type="range" min={6} max={48} value={nanoidSize} onChange={(e) => setNanoidSize(+e.target.value)} className="w-full accent-[var(--accent)]" />
                </label>
              )}

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} /> Uppercase</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={noHyphens} onChange={(e) => setNoHyphens(e.target.checked)} /> Strip hyphens</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={braces} onChange={(e) => setBraces(e.target.checked)} /> Wrap in {'{ }'}</label>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <input
                value={inspectInput}
                onChange={(e) => setInspectInput(e.target.value)}
                placeholder="Paste UUID, ULID, or ObjectId..."
                className="input-field font-mono text-sm"
              />
              {inspected && (
                <div className="surface-card p-3 space-y-1 font-mono">
                  <p className={inspected.valid ? 'text-[var(--success)]' : 'text-[var(--danger)]'}>
                    {inspected.kind}
                  </p>
                  {inspected.timestamp && <p className="text-secondary">Embedded timestamp: {inspected.timestamp}</p>}
                </div>
              )}
            </div>
          )
        }
        outputPane={
          <OutputPanel
            value={output}
            language={outFormat === 'json' ? 'json' : 'plain'}
            filename={outFormat === 'json' ? 'ids.json' : 'ids.txt'}
            label={`Generated (${ids.length})`}
            minHeight={280}
          />
        }
      />
    </div>
  );
}

// 2. HASH GENERATOR (hash-wasm: MD5, SHA-1/2/3, BLAKE2/3, CRC32, xxHash, HMAC, streamed files, compare)
const HASH_ALGOS = ['MD5', 'SHA-1', 'SHA-224', 'SHA-256', 'SHA-384', 'SHA-512', 'SHA3-256', 'SHA3-512', 'BLAKE2b', 'BLAKE3', 'CRC32', 'xxHash64'] as const;

async function computeDigestBytes(algo: (typeof HASH_ALGOS)[number], bytes: Uint8Array): Promise<string> {
  const hw = await import('hash-wasm');
  switch (algo) {
    case 'MD5': return hw.md5(bytes);
    case 'SHA-1': return hw.sha1(bytes);
    case 'SHA-224': return hw.sha224(bytes);
    case 'SHA-256': return hw.sha256(bytes);
    case 'SHA-384': return hw.sha384(bytes);
    case 'SHA-512': return hw.sha512(bytes);
    case 'SHA3-256': return hw.sha3(bytes, 256);
    case 'SHA3-512': return hw.sha3(bytes, 512);
    case 'BLAKE2b': return hw.blake2b(bytes);
    case 'BLAKE3': return hw.blake3(bytes);
    case 'CRC32': return hw.crc32(bytes);
    case 'xxHash64': return hw.xxhash64(bytes);
  }
}

function formatHexDigest(hex: string, format: 'hex-lower' | 'hex-upper' | 'base64' | 'base64url'): string {
  if (format === 'hex-upper') return hex.toUpperCase();
  if (format === 'base64' || format === 'base64url') {
    const bytes = new Uint8Array(hex.match(/.{1,2}/g)?.map((b) => parseInt(b, 16)) ?? []);
    const b64 = btoa(String.fromCharCode(...bytes));
    return format === 'base64url' ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
  }
  return hex.toLowerCase();
}

export function HashGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? 'NexaTools runs locally.');
  const [input, setInput] = useState(initialInput);
  const [algo, setAlgo] = useState<(typeof HASH_ALGOS)[number]>('SHA-256');
  const [hmacKey, setHmacKey] = useState('');
  const [outFmt, setOutFmt] = useState<'hex-lower' | 'hex-upper' | 'base64' | 'base64url'>('hex-lower');
  const [compareHash, setCompareHash] = useState('');
  const [digest, setDigest] = useState('');
  const [fileRows, setFileRows] = useState<{ name: string; size: number; hash: string }[]>([]);

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const bytes = new TextEncoder().encode(input);
      if (hmacKey) {
        const keyBytes = new TextEncoder().encode(hmacKey);
        const hw = await import('hash-wasm');
        let h: string;
        if (algo === 'SHA-256') {
          const inst = await hw.createHMAC(hw.createSHA256(), keyBytes);
          h = inst.init().update(bytes).digest('hex');
        } else if (algo === 'SHA-512') {
          const inst = await hw.createHMAC(hw.createSHA512(), keyBytes);
          h = inst.init().update(bytes).digest('hex');
        } else if (algo === 'MD5') {
          const inst = await hw.createHMAC(hw.createMD5(), keyBytes);
          h = inst.init().update(bytes).digest('hex');
        } else {
          h = await computeDigestBytes(algo, bytes);
        }
        if (!cancelled) setDigest(formatHexDigest(h, outFmt));
      } else {
        const hex = await computeDigestBytes(algo, bytes);
        if (!cancelled) setDigest(formatHexDigest(hex, outFmt));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [input, algo, hmacKey, outFmt]);

  const handleFiles = useCallback(
    async (files: File[]) => {
      const rows: { name: string; size: number; hash: string }[] = [];
      for (const f of files) {
        const buf = new Uint8Array(await f.arrayBuffer());
        const hex = await computeDigestBytes(algo, buf);
        rows.push({ name: f.name, size: f.size, hash: formatHexDigest(hex, outFmt) });
      }
      setFileRows(rows);
      if (rows[0]) setDigest(rows[0].hash);
    },
    [algo, outFmt],
  );

  const matchStatus = compareHash.trim()
    ? compareHash.trim().toLowerCase() === digest.trim().toLowerCase()
    : null;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      sensitive
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={input}
      onInputChange={setInput}
      output={fileRows.length ? fileRows.map((r) => `${r.hash}  ${r.name}`).join('\n') : digest}
      stats={computeTextStats(digest, null, true)}
      inputPane={
        <div className="space-y-3 text-xs">
          <div className="grid sm:grid-cols-2 gap-2">
            <select aria-label="Hash algorithm" value={algo} onChange={(e) => setAlgo(e.target.value as typeof algo)} className="input-field py-1.5 text-xs">
              {HASH_ALGOS.map((a) => <option key={a}>{a}</option>)}
            </select>
            <select aria-label="Output format" value={outFmt} onChange={(e) => setOutFmt(e.target.value as typeof outFmt)} className="input-field py-1.5 text-xs">
              <option value="hex-lower">Hex (lowercase)</option>
              <option value="hex-upper">Hex (UPPERCASE)</option>
              <option value="base64">Base64</option>
              <option value="base64url">Base64URL</option>
            </select>
          </div>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={5}
            placeholder="Paste text to hash..."
            aria-label="Hash input text"
            className="input-field font-mono text-xs"
          />
          <input
            value={hmacKey}
            onChange={(e) => setHmacKey(e.target.value)}
            placeholder="Optional HMAC secret key (MD5 / SHA-256 / SHA-512)..."
            className="input-field font-mono text-xs"
          />
          <FileDrop multiple onFilesLoaded={(files) => void handleFiles(files)} />
        </div>
      }
      outputPane={
        <div className="space-y-3 text-xs">
          <OutputPanel
            value={fileRows.length ? fileRows.map((r) => `${r.hash}  ${r.name}`).join('\n') : digest}
            filename="checksums.txt"
            label={`${algo} Digest`}
            minHeight={150}
          />
          <div className="surface-card p-3 space-y-2">
            <label className="block font-semibold text-foreground">Compare against expected checksum</label>
            <input
              value={compareHash}
              onChange={(e) => setCompareHash(e.target.value)}
              placeholder="Paste expected hash..."
              className="input-field font-mono text-xs"
            />
            {matchStatus !== null && (
              <p className={`inline-flex items-center gap-1.5 font-semibold ${matchStatus ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}>
                {matchStatus ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                <span>{matchStatus ? 'Checksum matches' : 'Checksum mismatch'}</span>
              </p>
            )}
          </div>
        </div>
      }
    />
  );
}

// 3. PASSWORD GENERATOR (Rejection sampling, Passphrase, PIN, zxcvbn-ts)
const EFF_MINI_WORDS = [
  'anchor', 'apricot', 'atlas', 'autumn', 'bamboo', 'beacon', 'breeze', 'canyon', 'cedar', 'cinder',
  'cobalt', 'compass', 'copper', 'coral', 'cosmos', 'crisp', 'cypress', 'delta', 'ember', 'emerald',
  'falcon', 'fathom', 'fern', 'flint', 'forest', 'fossil', 'frost', 'galaxy', 'glacier', 'granite',
  'harbor', 'hazel', 'helium', 'horizon', 'indigo', 'island', 'ivory', 'jasper', 'juniper', 'kelp',
  'kestrel', 'lagoon', 'lantern', 'larch', 'lemon', 'lichen', 'linden', 'lotus', 'lunar', 'maple',
  'marble', 'meadow', 'mercury', 'meteor', 'mint', 'mist', 'monarch', 'mosaic', 'moss', 'nebula',
  'nectar', 'nimbus', 'north', 'nutmeg', 'obsidian', 'ocean', 'ochre', 'olive', 'onyx', 'orbit',
  'orchid', 'osprey', 'otter', 'ozone', 'pacific', 'pebble', 'pepper', 'petal', 'phoenix', 'pine',
  'planet', 'plover', 'pollen', 'prairie', 'prism', 'quartz', 'quiver', 'radish', 'raven', 'redwood',
  'reef', 'ridge', 'ripple', 'river', 'rocket', 'saffron', 'sage', 'salmon', 'sandstone', 'sapphire',
  'saturn', 'sequoia', 'shadow', 'shale', 'shell', 'sierra', 'silver', 'slate', 'solstice', 'sonar',
  'sparrow', 'spruce', 'starlight', 'stone', 'summit', 'sunbeam', 'timber', 'topaz', 'torrent', 'trillium',
  'tundra', 'umber', 'valley', 'velvet', 'verbena', 'vertex', 'violet', 'walnut', 'willow', 'zephyr',
];

function unbiasedRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % maxExclusive;
  }
}

export function generateUnbiasedPassword(opts: {
  length: number;
  upper: boolean;
  lower: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  requireEach: boolean;
}): string {
  const stripAmbig = (s: string) => (opts.excludeAmbiguous ? s.replace(/[0O1lI]/g, '') : s);
  const pools: string[] = [];
  if (opts.upper) pools.push(stripAmbig('ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
  if (opts.lower) pools.push(stripAmbig('abcdefghijklmnopqrstuvwxyz'));
  if (opts.numbers) pools.push(stripAmbig('0123456789'));
  if (opts.symbols) pools.push('!@#$%^&*()-_=+[]{}|:,.?');
  const all = pools.join('');
  if (!all) return '';

  const chars: string[] = [];
  if (opts.requireEach) {
    for (const p of pools) {
      if (chars.length < opts.length && p.length > 0) chars.push(p[unbiasedRandomInt(p.length)]);
    }
  }
  while (chars.length < opts.length) {
    chars.push(all[unbiasedRandomInt(all.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = unbiasedRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function PasswordGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const [mode, setMode] = useState<'password' | 'passphrase' | 'pin'>('password');
  const [length, setLength] = useState(20);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [wordCount, setWordCount] = useState(5);
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(true);
  const [bulkCount, setBulkCount] = useState(1);
  const [tick, setTick] = useState(0);

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const generated = useMemo(() => {
    void tick;
    const n = Math.min(200, Math.max(1, bulkCount));
    return Array.from({ length: n }, () => {
      if (mode === 'pin') {
        return Array.from({ length: Math.min(24, Math.max(4, length)) }, () =>
          String(unbiasedRandomInt(10)),
        ).join('');
      }
      if (mode === 'passphrase') {
        const words = Array.from({ length: wordCount }, () => {
          const w = EFF_MINI_WORDS[unbiasedRandomInt(EFF_MINI_WORDS.length)];
          return capitalize ? w.charAt(0).toUpperCase() + w.slice(1) : w;
        });
        return words.join(separator);
      }
      return generateUnbiasedPassword({
        length: Math.min(256, Math.max(4, length)),
        upper,
        lower,
        numbers,
        symbols,
        excludeAmbiguous,
        requireEach: true,
      });
    });
  }, [mode, length, upper, lower, numbers, symbols, excludeAmbiguous, wordCount, separator, capitalize, bulkCount, tick]);

  const primary = generated[0] ?? '';
  const strength = useMemo(() => (primary ? zxcvbnChecker.check(primary) : null), [primary]);
  const output = generated.join('\n');

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="Password generator mode"
        value={mode}
        onChange={setMode}
        tabs={[
          { id: 'password', label: 'Random Password' },
          { id: 'passphrase', label: 'Passphrase' },
          { id: 'pin', label: 'Numeric PIN' },
        ]}
      />
      <ToolShell
        toolId={toolId}
        slug={slug}
        sensitive
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={primary}
        onInputChange={() => {}}
        output={output}
        primaryActions={
          <button type="button" onClick={() => setTick((t) => t + 1)} className="btn-primary text-xs min-h-[34px]">
            <RefreshCw className="w-3.5 h-3.5" aria-hidden />
            <span>Regenerate</span>
          </button>
        }
        stats={computeTextStats(output, null, true)}
        inputPane={
          <div className="space-y-4 text-xs">
            {mode !== 'passphrase' ? (
              <label className="block space-y-1">
                <div className="flex justify-between"><span>Length</span><span className="font-mono">{length}</span></div>
                <input type="range" min={4} max={mode === 'pin' ? 24 : 128} value={length} onChange={(e) => setLength(+e.target.value)} className="w-full accent-[var(--accent)]" />
              </label>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span>Words ({wordCount})</span>
                  <input type="range" min={3} max={10} value={wordCount} onChange={(e) => setWordCount(+e.target.value)} className="w-full accent-[var(--accent)]" />
                </label>
                <label className="space-y-1">
                  <span>Separator</span>
                  <input value={separator} onChange={(e) => setSeparator(e.target.value)} className="input-field py-1 font-mono text-xs" />
                </label>
              </div>
            )}

            {mode === 'password' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={upper} onChange={(e) => setUpper(e.target.checked)} /> Uppercase</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={lower} onChange={(e) => setLower(e.target.checked)} /> Lowercase</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={numbers} onChange={(e) => setNumbers(e.target.checked)} /> Numbers</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={symbols} onChange={(e) => setSymbols(e.target.checked)} /> Symbols</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={excludeAmbiguous} onChange={(e) => setExcludeAmbiguous(e.target.checked)} /> No 0O1lI</label>
              </div>
            )}

            {mode === 'passphrase' && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={capitalize} onChange={(e) => setCapitalize(e.target.checked)} /> Capitalize words</label>
            )}

            <label className="block space-y-1">
              <span>Bulk count (1–200)</span>
              <input type="number" min={1} max={200} value={bulkCount} onChange={(e) => setBulkCount(+e.target.value || 1)} className="input-field w-28 py-1 font-mono" />
            </label>

            {strength && (
              <div className="surface-card p-3 space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold">zxcvbn-ts Score: {strength.score}/4</span>
                  <span className="font-mono text-accent">{strength.crackTimes.offlineSlowHashingXPerSecond.display}</span>
                </div>
                <p className="text-[11px] text-muted">
                  Generated strictly in browser memory with rejection-sampled crypto.getRandomValues().
                </p>
              </div>
            )}
          </div>
        }
        outputPane={
          <OutputPanel value={output} filename="passwords.txt" label="Generated Output" minHeight={260} />
        }
      />
    </div>
  );
}
