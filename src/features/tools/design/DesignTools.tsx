'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { parse as parseColor, formatHex, formatRgb, formatHsl, oklch, converter, wcagContrast } from 'culori';
import { APCAcontrast, sRGBtoY } from 'apca-w3';
import { zipSync } from 'fflate';
import { ArrowLeftRight, Download, Pipette } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';
import { downloadBlob } from '@/lib/download';

const toOklch = converter('oklch');
const toOklab = converter('oklab');
const toHwb = converter('hwb');
const toP3 = converter('p3');
const toRgb = converter('rgb');

function to255(c: { r?: number; g?: number; b?: number } | undefined): [number, number, number] {
  return [
    Math.round(Math.min(1, Math.max(0, c?.r ?? 0)) * 255),
    Math.round(Math.min(1, Math.max(0, c?.g ?? 0)) * 255),
    Math.round(Math.min(1, Math.max(0, c?.b ?? 0)) * 255),
  ];
}

export function convertColorFormats(raw: string) {
  const parsed = parseColor(raw.trim());
  if (!parsed) return null;
  const rgb = toRgb(parsed);
  if (!rgb) return null;
  const hex = formatHex(rgb) ?? '#000000';
  const oklchVal = toOklch(parsed) ?? { mode: 'oklch', l: 0, c: 0, h: 0 };
  const oklabVal = toOklab(parsed) ?? { mode: 'oklab', l: 0, a: 0, b: 0 };
  const hwbVal = toHwb(parsed) ?? { mode: 'hwb', h: 0, w: 0, b: 0 };
  const p3Val = toP3(parsed) ?? { mode: 'p3', r: 0, g: 0, b: 0 };
  const [r, g, b] = to255(rgb);

  // CMYK
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  const c = k === 1 ? 0 : (1 - rn - k) / (1 - k);
  const m = k === 1 ? 0 : (1 - gn - k) / (1 - k);
  const y = k === 1 ? 0 : (1 - bn - k) / (1 - k);

  return {
    hex,
    rgb: formatRgb(rgb),
    hsl: formatHsl(rgb),
    hwb: `hwb(${Math.round(hwbVal.h ?? 0)} ${Math.round((hwbVal.w ?? 0) * 100)}% ${Math.round((hwbVal.b ?? 0) * 100)}%)`,
    oklch: `oklch(${(oklchVal.l ?? 0).toFixed(3)} ${(oklchVal.c ?? 0).toFixed(3)} ${(oklchVal.h ?? 0).toFixed(1)})`,
    oklab: `oklab(${(oklabVal.l ?? 0).toFixed(3)} ${(oklabVal.a ?? 0).toFixed(3)} ${(oklabVal.b ?? 0).toFixed(3)})`,
    p3: `color(display-p3 ${(p3Val.r ?? 0).toFixed(3)} ${(p3Val.g ?? 0).toFixed(3)} ${(p3Val.b ?? 0).toFixed(3)})`,
    cmyk: `cmyk(${Math.round(c * 100)}%, ${Math.round(m * 100)}%, ${Math.round(y * 100)}%, ${Math.round(k * 100)}%)`,
    androidXml: `<color name="brand_accent">${hex.toUpperCase()}</color>`,
    swiftUi: `Color(red: ${(r / 255).toFixed(3)}, green: ${(g / 255).toFixed(3)}, blue: ${(b / 255).toFixed(3)})`,
    compose: `Color(0xFF${hex.slice(1).toUpperCase()})`,
    flutter: `Color(0xFF${hex.slice(1).toUpperCase()})`,
    rgb255: [r, g, b] as [number, number, number],
  };
}

function generateScale50To950(hex: string) {
  const base = toOklch(parseColor(hex)!)!;
  const steps: [number, number][] = [
    [50, 0.97], [100, 0.93], [200, 0.87], [300, 0.78], [400, 0.69],
    [500, 0.60], [600, 0.51], [700, 0.42], [800, 0.34], [900, 0.26], [950, 0.19],
  ];
  return steps.map(([step, l]) => {
    const col = oklch({ mode: 'oklch', l, c: Math.min(base.c ?? 0.1, l > 0.9 ? 0.04 : base.c ?? 0.12), h: base.h ?? 0 });
    return { step, hex: (col ? formatHex(col) : undefined) ?? hex };
  });
}

// 1. COLOR CONVERTER & CONTRAST CHECKER
export function ColorConverterTool({ toolId, slug, initialMode }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? '#2ee6a6');
  const [tab, setTab] = useState<'convert' | 'contrast' | 'scale'>(
    initialMode === 'contrast' ? 'contrast' : 'convert',
  );
  const [colorStr, setColorStr] = useState(initialInput);
  const [fg, setFg] = useState('#0b1221');
  const [bg, setBg] = useState('#2ee6a6');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const converted = useMemo(() => convertColorFormats(colorStr), [colorStr]);
  const scale = useMemo(() => (converted ? generateScale50To950(converted.hex) : []), [converted]);

  const contrastStats = useMemo(() => {
    const fgCol = parseColor(fg);
    const bgCol = parseColor(bg);
    if (!fgCol || !bgCol) return null;
    const ratio = wcagContrast(fgCol, bgCol);
    const fgRgb = to255(toRgb(fgCol));
    const bgRgb = to255(toRgb(bgCol));
    const lc = Math.round(Math.abs(APCAcontrast(sRGBtoY(fgRgb), sRGBtoY(bgRgb))));
    return {
      ratio,
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3,
      aaaNormal: ratio >= 7,
      lc,
    };
  }, [fg, bg]);

  const suggestAccessibleFg = () => {
    const fgCol = parseColor(fg);
    const bgCol = parseColor(bg);
    if (!fgCol || !bgCol) return;
    const ok = toOklch(fgCol);
    if (!ok) return;
    for (let step = 0; step <= 100; step++) {
      for (const l of [Math.max(0.05, (ok.l ?? 0.5) - step * 0.01), Math.min(0.98, (ok.l ?? 0.5) + step * 0.01)]) {
        const candidate = oklch({ mode: 'oklch', l, c: ok.c ?? 0.05, h: ok.h ?? 0 });
        if (candidate && wcagContrast(candidate, bgCol) >= 4.5) {
          setFg(formatHex(candidate) ?? fg);
          return;
        }
      }
    }
  };

  const pickWithEyeDropper = async () => {
    if ('EyeDropper' in window) {
      try {
        // @ts-expect-error EyeDropper API in Chromium
        const ed = new window.EyeDropper();
        const res = (await ed.open()) as { sRGBHex: string };
        setColorStr(res.sRGBHex);
      } catch {
        /* cancelled */
      }
    }
  };

  const exportText =
    tab === 'scale'
      ? `:root {\n${scale.map((s) => `  --color-brand-${s.step}: ${s.hex};`).join('\n')}\n}`
      : converted
        ? JSON.stringify(converted, null, 2)
        : '';

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="Color tool tabs"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'convert', label: 'Convert & Export' },
          { id: 'contrast', label: 'WCAG 2.2 & APCA Contrast' },
          { id: 'scale', label: '50–950 Scale' },
        ]}
      />

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={colorStr}
        onInputChange={setColorStr}
        output={exportText}
        problems={!converted && tab !== 'contrast' ? [{ line: 1, col: 1, severity: 'error', message: 'Unrecognized CSS color format.' }] : []}
        stats={computeTextStats(exportText, null, Boolean(converted))}
        inputPane={
          tab === 'contrast' ? (
            <div className="space-y-4 text-xs">
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium block">Foreground</span>
                  <div className="flex gap-2">
                    <input type="color" value={formatHex(parseColor(fg) ?? '#0b1221') ?? '#0b1221'} onChange={(e) => setFg(e.target.value)} className="h-9 w-12 rounded bg-transparent cursor-pointer" />
                    <input value={fg} onChange={(e) => setFg(e.target.value)} className="input-field font-mono text-xs" />
                  </div>
                </label>
                <label className="space-y-1">
                  <span className="font-medium block">Background</span>
                  <div className="flex gap-2">
                    <input type="color" value={formatHex(parseColor(bg) ?? '#2ee6a6') ?? '#2ee6a6'} onChange={(e) => setBg(e.target.value)} className="h-9 w-12 rounded bg-transparent cursor-pointer" />
                    <input value={bg} onChange={(e) => setBg(e.target.value)} className="input-field font-mono text-xs" />
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { setFg(bg); setBg(fg); }} className="btn-secondary text-xs">
                  <ArrowLeftRight className="w-3.5 h-3.5" /> Swap Colors
                </button>
                <button type="button" onClick={suggestAccessibleFg} className="btn-primary text-xs">
                  Auto-suggest AA Foreground
                </button>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] p-6 space-y-2" style={{ color: fg, backgroundColor: bg }}>
                <p className="text-xl font-bold">Heading Contrast Sample (20px Bold)</p>
                <p className="text-sm">Normal body text sample at 14px to inspect legibility across contrast thresholds.</p>
              </div>

              {contrastStats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                  <div className="surface-card p-3"><p className="text-muted text-[10px]">WCAG Ratio</p><p className="text-lg font-bold">{contrastStats.ratio.toFixed(2)}:1</p></div>
                  <div className="surface-card p-3"><p className="text-muted text-[10px]">AA Normal (4.5)</p><p className={contrastStats.aaNormal ? 'text-[var(--success)] font-bold' : 'text-[var(--danger)] font-bold'}>{contrastStats.aaNormal ? 'PASS' : 'FAIL'}</p></div>
                  <div className="surface-card p-3"><p className="text-muted text-[10px]">AAA Normal (7.0)</p><p className={contrastStats.aaaNormal ? 'text-[var(--success)] font-bold' : 'text-[var(--danger)] font-bold'}>{contrastStats.aaaNormal ? 'PASS' : 'FAIL'}</p></div>
                  <div className="surface-card p-3"><p className="text-muted text-[10px]">APCA Lc</p><p className="text-lg font-bold text-accent">Lc {contrastStats.lc}</p></div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={converted?.hex ?? '#2ee6a6'}
                  onChange={(e) => setColorStr(e.target.value)}
                  className="h-10 w-14 rounded border border-[var(--border-default)] bg-transparent cursor-pointer"
                />
                <input
                  value={colorStr}
                  onChange={(e) => setColorStr(e.target.value)}
                  placeholder="Enter #hex, rgb(), hsl(), oklch(), or named color..."
                  className="input-field font-mono text-sm flex-1"
                />
                {typeof window !== 'undefined' && 'EyeDropper' in window && (
                  <button type="button" onClick={() => void pickWithEyeDropper()} className="btn-secondary text-xs" title="Pick color from screen">
                    <Pipette className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {converted && (
                <div className="grid sm:grid-cols-2 gap-2 font-mono">
                  {(
                    [
                      ['HEX', converted.hex],
                      ['OKLCH', converted.oklch],
                      ['RGB', converted.rgb],
                      ['HSL', converted.hsl],
                      ['HWB', converted.hwb],
                      ['Display-P3', converted.p3],
                      ['CMYK', converted.cmyk],
                      ['SwiftUI', converted.swiftUi],
                      ['Compose', converted.compose],
                      ['Android XML', converted.androidXml],
                    ] as const
                  ).map(([lbl, val]) => (
                    <div key={lbl} className="surface-card p-2.5">
                      <p className="text-[10px] text-muted">{lbl}</p>
                      <p className="text-foreground break-all mt-0.5">{val}</p>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'scale' && (
                <div className="grid grid-cols-11 gap-1 pt-2">
                  {scale.map((s) => (
                    <div key={s.step} className="text-center">
                      <div className="h-12 rounded border border-[var(--border-subtle)]" style={{ backgroundColor: s.hex }} title={`${s.step}: ${s.hex}`} />
                      <span className="font-mono text-[10px] text-muted block mt-1">{s.step}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        }
        outputPane={
          <OutputPanel
            value={exportText}
            language={tab === 'scale' ? 'css' : 'json'}
            filename={tab === 'scale' ? 'color-scale.css' : 'color-tokens.json'}
            label="Platform Tokens"
            minHeight={300}
          />
        }
      />
    </div>
  );
}

// 2. QR CODE GENERATOR
export function QrCodeGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const [tpl, setTpl] = useState<'url' | 'wifi' | 'vcard'>('url');
  const [text, setText] = useState('https://nexatools.site');
  const [wifiSsid, setWifiSsid] = useState('StudioNet');
  const [wifiPass, setWifiPass] = useState('secret123');
  const [wifiSec, setWifiSec] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [vName, setVName] = useState('Ada Lovelace');
  const [vEmail, setVEmail] = useState('ada@example.com');
  const [fgColor, setFgColor] = useState('#0b1221');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [dotType, setDotType] = useState<'square' | 'rounded' | 'dots'>('rounded');
  const [ecLevel, setEcLevel] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [size, setSize] = useState(280);
  const qrHostRef = useRef<HTMLDivElement | null>(null);
  const qrInstanceRef = useRef<import('qr-code-styling').default | null>(null);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const payload = useMemo(() => {
    if (tpl === 'wifi') return `WIFI:T:${wifiSec};S:${wifiSsid};P:${wifiPass};;`;
    if (tpl === 'vcard') return `BEGIN:VCARD\nVERSION:3.0\nFN:${vName}\nEMAIL:${vEmail}\nEND:VCARD`;
    return text;
  }, [tpl, text, wifiSec, wifiSsid, wifiPass, vName, vEmail]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const QRCodeStyling = (await import('qr-code-styling')).default;
      if (cancelled || !qrHostRef.current) return;
      qrHostRef.current.innerHTML = '';
      const qr = new QRCodeStyling({
        width: size,
        height: size,
        data: payload || ' ',
        margin: 8,
        qrOptions: { errorCorrectionLevel: ecLevel },
        dotsOptions: { color: fgColor, type: dotType },
        backgroundOptions: { color: bgColor },
      });
      qr.append(qrHostRef.current);
      qrInstanceRef.current = qr;
    })();
    return () => {
      cancelled = true;
    };
  }, [payload, fgColor, bgColor, dotType, ecLevel, size]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={payload}
      onInputChange={setText}
      output={payload}
      stats={computeTextStats(payload, null, Boolean(payload))}
      inputPane={
        <div className="space-y-4 text-xs">
          <Tabs
            ariaLabel="QR Payload Template"
            value={tpl}
            onChange={setTpl}
            tabs={[
              { id: 'url', label: 'URL / Text' },
              { id: 'wifi', label: 'WiFi Network' },
              { id: 'vcard', label: 'vCard Contact' },
            ]}
          />

          {tpl === 'url' && (
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="input-field font-mono text-xs" aria-label="QR payload" />
          )}
          {tpl === 'wifi' && (
            <div className="grid sm:grid-cols-3 gap-2">
              <input value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="SSID" className="input-field text-xs" />
              <input value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Password" className="input-field text-xs" />
              <select value={wifiSec} onChange={(e) => setWifiSec(e.target.value as typeof wifiSec)} className="input-field text-xs">
                <option value="WPA">WPA/WPA2</option>
                <option value="WEP">WEP</option>
                <option value="nopass">Open</option>
              </select>
            </div>
          )}
          {tpl === 'vcard' && (
            <div className="grid sm:grid-cols-2 gap-2">
              <input value={vName} onChange={(e) => setVName(e.target.value)} placeholder="Full name" className="input-field text-xs" />
              <input value={vEmail} onChange={(e) => setVEmail(e.target.value)} placeholder="Email" className="input-field text-xs" />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1"><span>Dot Style</span><select value={dotType} onChange={(e) => setDotType(e.target.value as typeof dotType)} className="input-field py-1 text-xs"><option value="rounded">Rounded</option><option value="square">Square</option><option value="dots">Dots</option></select></label>
            <label className="space-y-1"><span>Error Corr.</span><select value={ecLevel} onChange={(e) => setEcLevel(e.target.value as typeof ecLevel)} className="input-field py-1 text-xs"><option value="L">L (7%)</option><option value="M">M (15%)</option><option value="Q">Q (25%)</option><option value="H">H (30%)</option></select></label>
            <label className="space-y-1"><span>Foreground</span><input type="color" value={fgColor} onChange={(e) => setFgColor(e.target.value)} className="h-8 w-full rounded bg-transparent cursor-pointer" /></label>
            <label className="space-y-1"><span>Background</span><input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-8 w-full rounded bg-transparent cursor-pointer" /></label>
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between"><span>Size</span><span className="font-mono">{size}px</span></div>
            <input type="range" min={160} max={512} step={16} value={size} onChange={(e) => setSize(+e.target.value)} className="w-full accent-[var(--accent)]" />
          </label>
        </div>
      }
      outputPane={
        <div className="flex flex-col items-center justify-center gap-4 p-4 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-0)]">
          <div ref={qrHostRef} className="rounded-lg overflow-hidden bg-white p-2" />
          <div className="flex gap-2">
            <button type="button" onClick={() => void qrInstanceRef.current?.download({ name: 'nexatools-qr', extension: 'png' })} className="btn-primary text-xs">
              <Download className="w-3.5 h-3.5" /> Download PNG
            </button>
            <button type="button" onClick={() => void qrInstanceRef.current?.download({ name: 'nexatools-qr', extension: 'svg' })} className="btn-secondary text-xs">
              <Download className="w-3.5 h-3.5" /> Download SVG
            </button>
          </div>
        </div>
      }
    />
  );
}

// 3. IMAGE COMPRESSOR & CONVERTER + IMAGE TO BASE64
interface CompressedItem {
  name: string;
  origBytes: number;
  outBytes: number;
  url: string;
  blob: Blob;
  width: number;
  height: number;
}

export function ImageCompressorTool({ toolId, slug }: ToolComponentProps) {
  const [format, setFormat] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [quality, setQuality] = useState(0.82);
  const [maxSide, setMaxSide] = useState(0);
  const [results, setResults] = useState<CompressedItem[]>([]);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const processFiles = async (files: File[]) => {
    const out: CompressedItem[] = [];
    for (const file of files) {
      const bmp = await createImageBitmap(file);
      let w = bmp.width;
      let h = bmp.height;
      if (maxSide > 0 && Math.max(w, h) > maxSide) {
        const scale = maxSide / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bmp, 0, 0, w, h);
      const blob = await new Promise<Blob>((res) =>
        canvas.toBlob((b) => res(b ?? new Blob()), format, quality),
      );
      const ext = format.split('/')[1];
      const baseName = file.name.replace(/\.[^.]+$/, '');
      out.push({
        name: `${baseName}.${ext}`,
        origBytes: file.size,
        outBytes: blob.size,
        url: URL.createObjectURL(blob),
        blob,
        width: w,
        height: h,
      });
    }
    setResults(out);
  };

  const downloadZip = async () => {
    const entries: Record<string, Uint8Array> = {};
    for (const item of results) {
      entries[item.name] = new Uint8Array(await item.blob.arrayBuffer());
    }
    const zipped = zipSync(entries);
    downloadBlob(new Blob([zipped.buffer as ArrayBuffer], { type: 'application/zip' }), 'compressed-images.zip');
  };

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input=""
      onInputChange={() => {}}
      output={results.map((r) => `${r.name}: ${r.origBytes}B -> ${r.outBytes}B`).join('\n')}
      singlePane={
        <div className="space-y-4 text-xs">
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-medium block">Output format</span>
              <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="input-field py-1.5 text-xs">
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG (lossless)</option>
              </select>
            </label>
            <label className="space-y-1">
              <div className="flex justify-between"><span>Quality</span><span className="font-mono">{Math.round(quality * 100)}%</span></div>
              <input type="range" min={0.1} max={1} step={0.02} value={quality} onChange={(e) => setQuality(+e.target.value)} className="w-full accent-[var(--accent)] mt-2" />
            </label>
            <label className="space-y-1">
              <span className="font-medium block">Max side px (0 = keep original)</span>
              <input type="number" min={0} max={8000} value={maxSide} onChange={(e) => setMaxSide(+e.target.value || 0)} className="input-field py-1.5 font-mono text-xs" />
            </label>
          </div>

          <FileDrop accept="image/*" multiple onFilesLoaded={(files) => void processFiles(files)} />

          {results.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">Compressed Images ({results.length})</span>
                {results.length > 1 && (
                  <button type="button" onClick={() => void downloadZip()} className="btn-primary text-xs">
                    <Download className="w-3.5 h-3.5" /> Download ZIP
                  </button>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((r) => {
                  const pct = Math.round(((r.outBytes - r.origBytes) / r.origBytes) * 100);
                  return (
                    <div key={r.name} className="surface-card p-3 space-y-2">
                      <img src={r.url} alt={r.name} className="w-full h-36 object-contain rounded bg-[var(--surface-0)]" />
                      <div className="flex items-center justify-between font-mono">
                        <span className="truncate">{r.name}</span>
                        <span className="text-accent">{pct}%</span>
                      </div>
                      <p className="text-[11px] font-mono text-muted">
                        {(r.origBytes / 1024).toFixed(1)} KB → {(r.outBytes / 1024).toFixed(1)} KB ({r.width}×{r.height})
                      </p>
                      <button type="button" onClick={() => downloadBlob(r.blob, r.name)} className="btn-secondary w-full text-xs">
                        Download
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      }
      inputPane={<div />}
    />
  );
}

export function ImageToBase64Tool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? '');
  const [dataUri, setDataUri] = useState(initialInput);
  const [snippetKind, setSnippetKind] = useState<'uri' | 'css' | 'html'>('uri');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const handleFiles = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setDataUri(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const out =
    snippetKind === 'css'
      ? `background-image: url("${dataUri}");`
      : snippetKind === 'html'
        ? `<img src="${dataUri}" alt="Embedded image" />`
        : dataUri;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={dataUri}
      onInputChange={setDataUri}
      output={out}
      stats={computeTextStats(dataUri, null, Boolean(dataUri))}
      inputPane={
        <div className="space-y-3 text-xs">
          <FileDrop accept="image/*" onFilesLoaded={handleFiles} />
          {dataUri.startsWith('data:image/') && (
            <div className="surface-card p-3 flex justify-center">
              <img src={dataUri} alt="Base64 preview" className="max-h-48 rounded" />
            </div>
          )}
        </div>
      }
      outputPane={
        <div className="space-y-2">
          <Tabs
            ariaLabel="Output snippet format"
            value={snippetKind}
            onChange={setSnippetKind}
            tabs={[
              { id: 'uri', label: 'Data URI' },
              { id: 'css', label: 'CSS url()' },
              { id: 'html', label: 'HTML <img>' },
            ]}
          />
          <OutputPanel value={out} language="plain" filename="image-base64.txt" minHeight={260} />
        </div>
      }
    />
  );
}
