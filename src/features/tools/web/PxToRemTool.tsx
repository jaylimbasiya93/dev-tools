'use client';

import { useMemo, useState } from 'react';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { usePersistentOptions } from '@/hooks/usePersistentState';

const TW_SPACING: Record<number, string> = {
  0: '0', 1: 'px', 2: '0.5', 4: '1', 6: '1.5', 8: '2', 10: '2.5', 12: '3',
  14: '3.5', 16: '4', 20: '5', 24: '6', 28: '7', 32: '8', 36: '9', 40: '10',
  44: '11', 48: '12', 56: '14', 64: '16', 80: '20', 96: '24',
};

export function computeClamp(minPx: number, maxPx: number, minVw: number, maxVw: number, rootPx: number): string {
  const safeRoot = rootPx > 0 ? rootPx : 16;
  const spanVw = Math.max(1, maxVw - minVw);
  const slope = ((maxPx - minPx) / spanVw) * 100;
  const yIntercept = minPx - (slope * minVw) / 100;
  const minRem = Number((minPx / safeRoot).toFixed(4));
  const maxRem = Number((maxPx / safeRoot).toFixed(4));
  const yRem = Number((yIntercept / safeRoot).toFixed(4));
  const sign = yRem >= 0 ? '+' : '-';
  return `clamp(${minRem}rem, ${Math.abs(yRem)}rem ${sign} ${slope.toFixed(3)}vw, ${maxRem}rem)`;
}

export default function PxToRemTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const [tab, setTab] = useState<'units' | 'clamp' | 'scale'>('units');
  const [px, setPx] = useState(16);
  const [rootPx, setRootPx] = useState(16);
  const [contextPx, setContextPx] = useState(16);
  const [vwWidth, setVwWidth] = useState(1440);
  const [vhHeight, setVhHeight] = useState(900);
  const [batchInput, setBatchInput] = useState('12, 14, 16, 18, 20, 24, 32, 48, 64');

  // Fluid clamp state
  const [minPx, setMinPx] = useState(18);
  const [maxPx, setMaxPx] = useState(36);
  const [minVw, setMinVw] = useState(375);
  const [maxVw, setMaxVw] = useState(1280);

  // Type scale state
  const [scaleBase, setScaleBase] = useState(16);
  const [scaleRatio, setScaleRatio] = useState(1.25);

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const batchRows = useMemo(() => {
    return batchInput
      .split(/[\s,;]+/)
      .map((s) => parseFloat(s))
      .filter((n) => !Number.isNaN(n))
      .map((val) => ({
        px: val,
        rem: Number((val / rootPx).toFixed(4)),
        em: Number((val / contextPx).toFixed(4)),
        pt: Number((val * 0.75).toFixed(2)),
        vw: Number(((val / vwWidth) * 100).toFixed(3)),
        tw: TW_SPACING[val] ?? `p-[${val}px]`,
      }));
  }, [batchInput, rootPx, contextPx, vwWidth]);

  const clampExpr = useMemo(
    () => computeClamp(minPx, maxPx, minVw, maxVw, rootPx),
    [minPx, maxPx, minVw, maxVw, rootPx],
  );

  const typeScaleCss = useMemo(() => {
    const steps = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'];
    const baseIndex = 2;
    return `:root {\n${steps
      .map((name, i) => {
        const sizePx = scaleBase * Math.pow(scaleRatio, i - baseIndex);
        const rem = Number((sizePx / rootPx).toFixed(4));
        return `  --text-${name}: ${rem}rem; /* ${sizePx.toFixed(1)}px */`;
      })
      .join('\n')}\n}`;
  }, [scaleBase, scaleRatio, rootPx]);

  const outputText =
    tab === 'clamp'
      ? `font-size: ${clampExpr};`
      : tab === 'scale'
        ? typeScaleCss
        : `:root {\n${batchRows.map((r) => `  --space-${r.px}: ${r.rem}rem;`).join('\n')}\n}`;

  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="Calculator mode"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'units', label: 'PX / REM / EM / VW' },
          { id: 'clamp', label: 'Fluid clamp()' },
          { id: 'scale', label: 'Modular Type Scale' },
        ]}
      />

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={batchInput}
        onInputChange={setBatchInput}
        output={outputText}
        stats={computeTextStats(outputText, null, true)}
        inputPane={
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-foreground block">Root (html) px</span>
                <input type="number" min={8} max={32} value={rootPx} onChange={(e) => setRootPx(+e.target.value || 16)} className="input-field font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-foreground block">Parent (em) px</span>
                <input type="number" min={8} max={64} value={contextPx} onChange={(e) => setContextPx(+e.target.value || 16)} className="input-field font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-foreground block">Viewport W×H</span>
                <div className="flex gap-1">
                  <input type="number" value={vwWidth} onChange={(e) => setVwWidth(+e.target.value || 1440)} className="input-field font-mono" aria-label="Viewport width" />
                  <input type="number" value={vhHeight} onChange={(e) => setVhHeight(+e.target.value || 900)} className="input-field font-mono" aria-label="Viewport height" />
                </div>
              </label>
            </div>

            {tab === 'units' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-medium text-foreground block">Pixels (px)</span>
                    <input type="number" value={px} onChange={(e) => setPx(+e.target.value || 0)} className="input-field font-mono text-base" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-foreground block">REM (at {rootPx}px root)</span>
                    <input
                      type="number"
                      step={0.0625}
                      value={Number((px / rootPx).toFixed(4))}
                      onChange={(e) => setPx((parseFloat(e.target.value) || 0) * rootPx)}
                      className="input-field font-mono text-base"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono">
                  <div className="surface-card p-2.5"><p className="text-muted text-[10px]">EM</p><p className="font-semibold">{(px / contextPx).toFixed(4)}em</p></div>
                  <div className="surface-card p-2.5"><p className="text-muted text-[10px]">PT</p><p className="font-semibold">{(px * 0.75).toFixed(2)}pt</p></div>
                  <div className="surface-card p-2.5"><p className="text-muted text-[10px]">VW</p><p className="font-semibold">{((px / vwWidth) * 100).toFixed(3)}vw</p></div>
                  <div className="surface-card p-2.5"><p className="text-muted text-[10px]">VH</p><p className="font-semibold">{((px / vhHeight) * 100).toFixed(3)}vh</p></div>
                  <div className="surface-card p-2.5"><p className="text-muted text-[10px]">%</p><p className="font-semibold">{((px / contextPx) * 100).toFixed(1)}%</p></div>
                </div>

                <label className="space-y-1 block">
                  <span className="font-medium text-foreground block">Batch px values (comma or space separated)</span>
                  <input value={batchInput} onChange={(e) => setBatchInput(e.target.value)} className="input-field font-mono" />
                </label>

                <div className="surface-card overflow-auto max-h-56">
                  <table className="w-full font-mono text-xs">
                    <thead className="bg-[var(--surface-2)] text-muted border-b border-[var(--border-subtle)]">
                      <tr><th className="text-left p-2">px</th><th className="text-left p-2">rem</th><th className="text-left p-2">em</th><th className="text-left p-2">pt</th><th className="text-left p-2">Tailwind</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {batchRows.map((r, i) => (
                        <tr key={i}><td className="p-2">{r.px}px</td><td className="p-2 text-accent">{r.rem}rem</td><td className="p-2">{r.em}em</td><td className="p-2">{r.pt}pt</td><td className="p-2 text-muted">{r.tw}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {tab === 'clamp' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1"><span className="font-medium block">Min size (px)</span><input type="number" value={minPx} onChange={(e) => setMinPx(+e.target.value)} className="input-field font-mono" /></label>
                  <label className="space-y-1"><span className="font-medium block">Max size (px)</span><input type="number" value={maxPx} onChange={(e) => setMaxPx(+e.target.value)} className="input-field font-mono" /></label>
                  <label className="space-y-1"><span className="font-medium block">Min viewport (px)</span><input type="number" value={minVw} onChange={(e) => setMinVw(+e.target.value)} className="input-field font-mono" /></label>
                  <label className="space-y-1"><span className="font-medium block">Max viewport (px)</span><input type="number" value={maxVw} onChange={(e) => setMaxVw(+e.target.value)} className="input-field font-mono" /></label>
                </div>
                <div className="surface-card p-4">
                  <p className="text-muted text-[11px] mb-2">Live Clamp Preview</p>
                  <p style={{ fontSize: clampExpr }} className="font-semibold text-foreground leading-tight">
                    Fluid responsive heading
                  </p>
                </div>
              </div>
            )}

            {tab === 'scale' && (
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium block">Base font size (px)</span>
                  <input type="number" value={scaleBase} onChange={(e) => setScaleBase(+e.target.value || 16)} className="input-field font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium block">Scale ratio</span>
                  <select value={scaleRatio} onChange={(e) => setScaleRatio(+e.target.value)} className="input-field">
                    <option value={1.125}>Major Second (1.125)</option>
                    <option value={1.2}>Minor Third (1.200)</option>
                    <option value={1.25}>Major Third (1.250)</option>
                    <option value={1.333}>Perfect Fourth (1.333)</option>
                    <option value={1.414}>Augmented Fourth (1.414)</option>
                    <option value={1.618}>Golden Ratio (1.618)</option>
                  </select>
                </label>
              </div>
            )}
          </div>
        }
        outputPane={
          <OutputPanel value={outputText} language="css" filename="tokens.css" label="CSS Output" minHeight={320} />
        }
      />
    </div>
  );
}
