'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Shuffle, Play, Pause } from 'lucide-react';
import type { ToolComponentProps } from '@/tools/types';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { usePersistentOptions } from '@/hooks/usePersistentState';

// 1. GRADIENT GENERATOR
interface GradientStop {
  id: string;
  color: string;
  pos: number;
}

export function GradientGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [kind, setKind] = useState<'linear' | 'radial' | 'conic'>('linear');
  const [repeating, setRepeating] = useState(false);
  const [angle, setAngle] = useState(135);
  const [interp, setInterp] = useState<'srgb' | 'oklch'>('oklch');
  const [stops, setStops] = useState<GradientStop[]>([
    { id: '1', color: '#2ee6a6', pos: 0 },
    { id: '2', color: '#3b82f6', pos: 55 },
    { id: '3', color: '#7c5cff', pos: 100 },
  ]);
  const [target, setTarget] = useState<'css' | 'tailwind' | 'swiftui' | 'compose' | 'android'>('css');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const sortedStops = useMemo(() => [...stops].sort((a, b) => a.pos - b.pos), [stops]);
  const stopList = sortedStops.map((s) => `${s.color} ${s.pos}%`).join(', ');
  const fnPrefix = repeating ? 'repeating-' : '';
  const spaceSuffix = interp === 'oklch' ? ' in oklch' : '';

  const cssGradient = useMemo(() => {
    if (kind === 'radial') return `${fnPrefix}radial-gradient(circle at center${spaceSuffix}, ${stopList})`;
    if (kind === 'conic') return `${fnPrefix}conic-gradient(from ${angle}deg${spaceSuffix}, ${stopList})`;
    return `${fnPrefix}linear-gradient(${angle}deg${spaceSuffix}, ${stopList})`;
  }, [fnPrefix, kind, angle, spaceSuffix, stopList]);

  const codeOut = useMemo(() => {
    if (target === 'tailwind') {
      return `<div className="bg-[${cssGradient.replace(/\s+/g, '_')}]" />`;
    }
    if (target === 'swiftui') {
      const cols = sortedStops.map((s) => `Color(hex: "${s.color}")`).join(', ');
      return `LinearGradient(\n  colors: [${cols}],\n  startPoint: .topLeading,\n  endPoint: .bottomTrailing\n)`;
    }
    if (target === 'compose') {
      const cols = sortedStops.map((s) => `Color(0xFF${s.color.slice(1).toUpperCase()})`).join(', ');
      return `Brush.linearGradient(\n  colors = listOf(${cols})\n)`;
    }
    if (target === 'android') {
      const first = sortedStops[0]?.color ?? '#2ee6a6';
      const last = sortedStops[sortedStops.length - 1]?.color ?? '#7c5cff';
      return `<shape xmlns:android="http://schemas.android.com/apk/res/android">\n  <gradient\n    android:angle="${angle}"\n    android:startColor="${first}"\n    android:endColor="${last}"\n    android:type="${kind === 'radial' ? 'radial' : 'linear'}" />\n</shape>`;
    }
    return `.element {\n  background: ${cssGradient};\n}`;
  }, [target, cssGradient, sortedStops, angle, kind]);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={codeOut}
      onInputChange={() => {}}
      output={codeOut}
      stats={computeTextStats(codeOut, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-2 items-center">
            <Tabs
              ariaLabel="Gradient type"
              value={kind}
              onChange={setKind}
              tabs={[
                { id: 'linear', label: 'Linear' },
                { id: 'radial', label: 'Radial' },
                { id: 'conic', label: 'Conic' },
              ]}
            />
            <select value={interp} onChange={(e) => setInterp(e.target.value as 'srgb' | 'oklch')} className="btn-secondary text-xs min-h-[32px]" aria-label="Interpolation space">
              <option value="oklch">OKLCH interpolation</option>
              <option value="srgb">sRGB interpolation</option>
            </select>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={repeating} onChange={(e) => setRepeating(e.target.checked)} className="accent-[var(--accent)]" />
              <span>Repeating</span>
            </label>
          </div>

          {kind !== 'radial' && (
            <label className="block space-y-1">
              <div className="flex justify-between"><span>Angle</span><span className="font-mono">{angle}°</span></div>
              <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(+e.target.value)} className="w-full accent-[var(--accent)]" />
            </label>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Color Stops</span>
              <button
                type="button"
                onClick={() =>
                  setStops((prev) => [...prev, { id: String(Date.now()), color: '#10b981', pos: 75 }])
                }
                className="btn-secondary text-xs py-1 min-h-[28px]"
              >
                <Plus className="w-3 h-3" /> Add Stop
              </button>
            </div>
            {stops.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <input
                  type="color"
                  value={s.color}
                  onChange={(e) =>
                    setStops((prev) => prev.map((x) => (x.id === s.id ? { ...x, color: e.target.value } : x)))
                  }
                  className="h-8 w-10 rounded border border-[var(--border-default)] bg-transparent cursor-pointer"
                />
                <input
                  value={s.color}
                  onChange={(e) =>
                    setStops((prev) => prev.map((x) => (x.id === s.id ? { ...x, color: e.target.value } : x)))
                  }
                  className="input-field w-24 py-1 font-mono text-xs min-h-[32px]"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={s.pos}
                  onChange={(e) =>
                    setStops((prev) => prev.map((x) => (x.id === s.id ? { ...x, pos: +e.target.value } : x)))
                  }
                  className="flex-1 accent-[var(--accent)]"
                />
                <span className="font-mono w-10 text-right tabular-nums">{s.pos}%</span>
                {stops.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setStops((prev) => prev.filter((x) => x.id !== s.id))}
                    aria-label="Remove stop"
                    className="btn-ghost p-1 text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div
            className="h-44 rounded-[var(--radius-md)] border border-[var(--border-default)]"
            style={{ background: cssGradient }}
            aria-label="Live gradient preview"
          />
        </div>
      }
      outputPane={
        <div className="space-y-3">
          <Tabs
            ariaLabel="Gradient export target"
            value={target}
            onChange={setTarget}
            tabs={[
              { id: 'css', label: 'CSS' },
              { id: 'tailwind', label: 'Tailwind' },
              { id: 'swiftui', label: 'SwiftUI' },
              { id: 'compose', label: 'Compose' },
              { id: 'android', label: 'Android XML' },
            ]}
          />
          <OutputPanel value={codeOut} language={target === 'android' ? 'xml' : 'css'} filename={`gradient.${target === 'android' ? 'xml' : 'css'}`} minHeight={260} />
        </div>
      }
    />
  );
}

// 2. BOX SHADOW GENERATOR
interface ShadowLayer {
  id: string;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  alpha: number;
  inset: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  if (Number.isNaN(n)) return `rgba(0,0,0,${alpha})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function BoxShadowGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [layers, setLayers] = useState<ShadowLayer[]>([
    { id: '1', x: 0, y: 2, blur: 6, spread: 0, color: '#000000', alpha: 0.16, inset: false },
    { id: '2', x: 0, y: 14, blur: 28, spread: -4, color: '#000000', alpha: 0.24, inset: false },
  ]);
  const [target, setTarget] = useState<'css' | 'tailwind' | 'swiftui' | 'compose'>('css');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const shadowVal = layers
    .map((l) => `${l.inset ? 'inset ' : ''}${l.x}px ${l.y}px ${l.blur}px ${l.spread}px ${hexToRgba(l.color, l.alpha)}`)
    .join(', ');

  const codeOut =
    target === 'tailwind'
      ? `<div className="shadow-[${shadowVal.replace(/,\s*/g, ',').replace(/\s+/g, '_')}]" />`
      : target === 'swiftui'
        ? `.shadow(color: .black.opacity(${layers[0]?.alpha ?? 0.2}), radius: ${(layers[0]?.blur ?? 10) / 2}, x: ${layers[0]?.x ?? 0}, y: ${layers[0]?.y ?? 4})`
        : target === 'compose'
          ? `Modifier.shadow(elevation = ${Math.max(2, Math.round((layers[0]?.blur ?? 8) / 2))}.dp, shape = RoundedCornerShape(12.dp))`
          : `.card {\n  box-shadow: ${shadowVal};\n}`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={codeOut}
      onInputChange={() => {}}
      output={codeOut}
      stats={computeTextStats(codeOut, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setLayers([
                    { id: '1', x: 0, y: 1, blur: 3, spread: 0, color: '#000000', alpha: 0.14, inset: false },
                    { id: '2', x: 0, y: 8, blur: 20, spread: -2, color: '#000000', alpha: 0.2, inset: false },
                  ])
                }
                className="btn-secondary text-xs py-1 min-h-[28px]"
              >
                Material Card
              </button>
              <button
                type="button"
                onClick={() =>
                  setLayers([{ id: '1', x: 0, y: 0, blur: 24, spread: 0, color: '#2ee6a6', alpha: 0.3, inset: false }])
                }
                className="btn-secondary text-xs py-1 min-h-[28px]"
              >
                Accent Glow
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                setLayers((p) => [...p, { id: String(Date.now()), x: 0, y: 6, blur: 16, spread: 0, color: '#000000', alpha: 0.2, inset: false }])
              }
              className="btn-primary text-xs py-1 min-h-[28px]"
            >
              <Plus className="w-3 h-3" /> Layer
            </button>
          </div>

          <div className="space-y-3 max-h-60 overflow-auto pr-1">
            {layers.map((l, idx) => (
              <div key={l.id} className="surface-card p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Layer {idx + 1}</span>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={l.inset} onChange={(e) => setLayers((p) => p.map((x) => (x.id === l.id ? { ...x, inset: e.target.checked } : x)))} />
                      <span>Inset</span>
                    </label>
                    <input type="color" value={l.color} onChange={(e) => setLayers((p) => p.map((x) => (x.id === l.id ? { ...x, color: e.target.value } : x)))} className="h-6 w-8 bg-transparent" />
                    {layers.length > 1 && (
                      <button type="button" onClick={() => setLayers((p) => p.filter((x) => x.id !== l.id))} className="text-[var(--danger)] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {([
                    ['X', l.x, -40, 40, (v: number) => ({ x: v })],
                    ['Y', l.y, -40, 40, (v: number) => ({ y: v })],
                    ['Blur', l.blur, 0, 80, (v: number) => ({ blur: v })],
                    ['Spread', l.spread, -30, 30, (v: number) => ({ spread: v })],
                    ['Alpha', Math.round(l.alpha * 100), 0, 100, (v: number) => ({ alpha: v / 100 })],
                  ] as const).map(([lbl, val, min, max, patch]) => (
                    <label key={lbl} className="space-y-0.5">
                      <span className="text-[10px] text-muted">{lbl}: {val}</span>
                      <input type="range" min={min} max={max} value={val} onChange={(e) => setLayers((p) => p.map((x) => (x.id === l.id ? { ...x, ...patch(+e.target.value) } : x)))} className="w-full accent-[var(--accent)]" />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="h-40 rounded-[var(--radius-md)] bg-[#f4f7fc] flex items-center justify-center p-6">
            <div className="w-44 h-24 rounded-xl bg-white flex items-center justify-center text-[#0b1221] font-semibold" style={{ boxShadow: shadowVal }}>
              Preview Card
            </div>
          </div>
        </div>
      }
      outputPane={
        <div className="space-y-3">
          <Tabs
            ariaLabel="Shadow export target"
            value={target}
            onChange={setTarget}
            tabs={[
              { id: 'css', label: 'CSS' },
              { id: 'tailwind', label: 'Tailwind' },
              { id: 'swiftui', label: 'SwiftUI' },
              { id: 'compose', label: 'Compose' },
            ]}
          />
          <OutputPanel value={codeOut} language="css" filename="shadow.css" minHeight={260} />
        </div>
      }
    />
  );
}

// 3. BORDER RADIUS / BLOB GENERATOR
export function BorderRadiusGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [tl, setTl] = useState(62);
  const [tr, setTr] = useState(38);
  const [br, setBr] = useState(46);
  const [bl, setBl] = useState(54);
  const [vtl, setVtl] = useState(60);
  const [vtr, setVtr] = useState(42);
  const [vbr, setVbr] = useState(58);
  const [vbl, setVbl] = useState(40);
  const [unit, setUnit] = useState<'%' | 'px'>('%');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const value = `${tl}${unit} ${tr}${unit} ${br}${unit} ${bl}${unit} / ${vtl}${unit} ${vtr}${unit} ${vbr}${unit} ${vbl}${unit}`;
  const css = `.blob {\n  border-radius: ${value};\n}`;

  const randomize = () => {
    const r = () => Math.floor(25 + Math.random() * 55);
    setTl(r()); setTr(r()); setBr(r()); setBl(r());
    setVtl(r()); setVtr(r()); setVbr(r()); setVbl(r());
  };

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={css}
      onInputChange={() => {}}
      output={css}
      stats={computeTextStats(css, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setUnit('%')} className={`btn-secondary text-xs py-1 min-h-[28px] ${unit === '%' ? 'border-[var(--accent)] text-accent' : ''}`}>%</button>
              <button type="button" onClick={() => setUnit('px')} className={`btn-secondary text-xs py-1 min-h-[28px] ${unit === 'px' ? 'border-[var(--accent)] text-accent' : ''}`}>px</button>
            </div>
            <button type="button" onClick={randomize} className="btn-primary text-xs py-1 min-h-[28px]">
              <Shuffle className="w-3 h-3" /> Random Blob
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {([
              ['H Top-Left', tl, setTl],
              ['H Top-Right', tr, setTr],
              ['H Bottom-Right', br, setBr],
              ['H Bottom-Left', bl, setBl],
              ['V Top-Left', vtl, setVtl],
              ['V Top-Right', vtr, setVtr],
              ['V Bottom-Right', vbr, setVbr],
              ['V Bottom-Left', vbl, setVbl],
            ] as const).map(([label, val, set]) => (
              <label key={label} className="space-y-0.5">
                <div className="flex justify-between text-[11px]"><span>{label}</span><span className="font-mono">{val}{unit}</span></div>
                <input type="range" min={0} max={unit === '%' ? 100 : 120} value={val} onChange={(e) => set(+e.target.value)} className="w-full accent-[var(--accent)]" />
              </label>
            ))}
          </div>
          <div className="flex justify-center py-4 bg-[var(--surface-0)] rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
            <div className="w-40 h-40 bg-gradient-to-br from-[#2ee6a6] to-[#3b82f6] transition-all duration-200" style={{ borderRadius: value }} />
          </div>
        </div>
      }
      outputPane={<OutputPanel value={css} language="css" filename="border-radius.css" minHeight={320} />}
    />
  );
}

// 4. FLEXBOX GENERATOR
export function FlexboxGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [direction, setDirection] = useState<'row' | 'column' | 'row-reverse' | 'column-reverse'>('row');
  const [wrap, setWrap] = useState<'nowrap' | 'wrap' | 'wrap-reverse'>('wrap');
  const [justify, setJustify] = useState('space-between');
  const [align, setAlign] = useState('center');
  const [gap, setGap] = useState('12px');
  const [count, setCount] = useState(4);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const css = `.container {\n  display: flex;\n  flex-direction: ${direction};\n  flex-wrap: ${wrap};\n  justify-content: ${justify};\n  align-items: ${align};\n  gap: ${gap};\n}`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={css}
      onInputChange={() => {}}
      output={css}
      stats={computeTextStats(css, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1"><span>Direction</span><select value={direction} onChange={(e) => setDirection(e.target.value as typeof direction)} className="input-field py-1.5 text-xs">{['row', 'column', 'row-reverse', 'column-reverse'].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1"><span>Wrap</span><select value={wrap} onChange={(e) => setWrap(e.target.value as typeof wrap)} className="input-field py-1.5 text-xs">{['nowrap', 'wrap', 'wrap-reverse'].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1"><span>Justify Content</span><select value={justify} onChange={(e) => setJustify(e.target.value)} className="input-field py-1.5 text-xs">{['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1"><span>Align Items</span><select value={align} onChange={(e) => setAlign(e.target.value)} className="input-field py-1.5 text-xs">{['stretch', 'flex-start', 'center', 'flex-end', 'baseline'].map((v) => <option key={v}>{v}</option>)}</select></label>
            <label className="space-y-1"><span>Gap</span><input value={gap} onChange={(e) => setGap(e.target.value)} className="input-field py-1.5 text-xs font-mono" /></label>
            <label className="space-y-1"><span>Items ({count})</span><input type="range" min={1} max={10} value={count} onChange={(e) => setCount(+e.target.value)} className="w-full accent-[var(--accent)] mt-2" /></label>
          </div>
          <div
            className="min-h-[180px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 flex"
            style={{ flexDirection: direction, flexWrap: wrap, justifyContent: justify, alignItems: align, gap }}
          >
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className="rounded-[var(--radius-sm)] bg-[var(--accent-subtle)] border border-[var(--accent-border)] text-accent font-mono px-4 py-3 text-center">
                Item {i + 1}
              </div>
            ))}
          </div>
        </div>
      }
      outputPane={<OutputPanel value={css} language="css" filename="flexbox.css" minHeight={300} />}
    />
  );
}

// 5. GRID GENERATOR
export function GridGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [cols, setCols] = useState(3);
  const [rows, setRows] = useState(2);
  const [gap, setGap] = useState('16px');
  const [spanFirst, setSpanFirst] = useState(2);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const css = `.grid {\n  display: grid;\n  grid-template-columns: repeat(${cols}, minmax(0, 1fr));\n  grid-template-rows: repeat(${rows}, minmax(64px, auto));\n  gap: ${gap};\n}\n.grid-item-1 {\n  grid-column: span ${Math.min(spanFirst, cols)};\n}`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={css}
      onInputChange={() => {}}
      output={css}
      stats={computeTextStats(css, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="space-y-1"><span>Columns</span><input type="number" min={1} max={12} value={cols} onChange={(e) => setCols(Math.max(1, +e.target.value))} className="input-field py-1.5 text-xs font-mono" /></label>
            <label className="space-y-1"><span>Rows</span><input type="number" min={1} max={8} value={rows} onChange={(e) => setRows(Math.max(1, +e.target.value))} className="input-field py-1.5 text-xs font-mono" /></label>
            <label className="space-y-1"><span>Gap</span><input value={gap} onChange={(e) => setGap(e.target.value)} className="input-field py-1.5 text-xs font-mono" /></label>
            <label className="space-y-1"><span>Item 1 span</span><input type="number" min={1} max={cols} value={spanFirst} onChange={(e) => setSpanFirst(Math.max(1, +e.target.value))} className="input-field py-1.5 text-xs font-mono" /></label>
          </div>
          <div
            className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 grid"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap }}
          >
            {Array.from({ length: Math.max(1, cols * rows - Math.max(0, Math.min(spanFirst, cols) - 1)) }, (_, i) => (
              <div
                key={i}
                style={i === 0 ? { gridColumn: `span ${Math.min(spanFirst, cols)}` } : undefined}
                className="rounded-[var(--radius-sm)] bg-[var(--surface-2)] border border-[var(--border-default)] py-5 text-center font-mono text-foreground"
              >
                {i + 1}
              </div>
            ))}
          </div>
        </div>
      }
      outputPane={<OutputPanel value={css} language="css" filename="grid.css" minHeight={300} />}
    />
  );
}

// 6. ANIMATION & EASING GENERATOR
export function AnimationGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [name, setName] = useState('slideUp');
  const [durationMs, setDurationMs] = useState(280);
  const [x1, setX1] = useState(0.16);
  const [y1, setY1] = useState(1);
  const [x2, setX2] = useState(0.3);
  const [y2, setY2] = useState(1);
  const [playing, setPlaying] = useState(true);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const bezier = `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;
  const css = `@keyframes ${name} {\n  from {\n    opacity: 0;\n    transform: translateY(14px) scale(0.98);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n\n.animated {\n  animation: ${name} ${durationMs}ms ${bezier} both;\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .animated {\n    animation: none;\n  }\n}`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={css}
      onInputChange={() => {}}
      output={css}
      stats={computeTextStats(css, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1"><span>Keyframe name</span><input value={name} onChange={(e) => setName(e.target.value)} className="input-field py-1.5 text-xs font-mono" /></label>
            <label className="space-y-1"><span>Duration (ms)</span><input type="number" min={50} max={5000} step={20} value={durationMs} onChange={(e) => setDurationMs(+e.target.value || 250)} className="input-field py-1.5 text-xs font-mono" /></label>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {([['X1', x1, setX1], ['Y1', y1, setY1], ['X2', x2, setX2], ['Y2', y2, setY2]] as const).map(([l, v, s]) => (
              <label key={l} className="space-y-0.5">
                <span className="text-[11px] font-mono">{l}: {v}</span>
                <input type="range" min={0} max={1} step={0.02} value={v} onChange={(e) => s(+e.target.value)} className="w-full accent-[var(--accent)]" />
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4 surface-card p-4">
            <svg viewBox="0 0 100 100" className="w-24 h-24 bg-[var(--surface-0)] rounded border border-[var(--border-subtle)] shrink-0">
              <path d={`M 10 90 C ${10 + x1 * 80} ${90 - y1 * 80}, ${10 + x2 * 80} ${90 - y2 * 80}, 90 10`} fill="none" stroke="var(--accent)" strokeWidth="3" />
            </svg>
            <div className="flex-1 flex flex-col items-center gap-3">
              <div
                key={playing ? `${durationMs}-${x1}-${y1}` : 'paused'}
                className="w-14 h-14 rounded-lg bg-[var(--accent)]"
                style={{
                  transition: `transform ${durationMs}ms ${bezier}`,
                  transform: playing ? 'translateX(40px)' : 'translateX(-40px)',
                }}
              />
              <button type="button" onClick={() => setPlaying((p) => !p)} className="btn-secondary text-xs py-1 min-h-[28px]">
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>Toggle Motion</span>
              </button>
            </div>
          </div>
        </div>
      }
      outputPane={<OutputPanel value={css} language="css" filename="animation.css" minHeight={300} />}
    />
  );
}

// 7. CSS SHAPE / SVG WAVE GENERATOR
const CLIP_PRESETS: Record<string, string> = {
  chevron: 'polygon(0% 0%, 85% 0%, 100% 50%, 85% 100%, 0% 100%, 15% 50%)',
  hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
  star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
  diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  circle: 'circle(48% at 50% 50%)',
};

export function CssShapeGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const [preset, setPreset] = useState<string>('chevron');
  const [customClip, setCustomClip] = useState(CLIP_PRESETS.chevron);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const css = `.shape {\n  clip-path: ${customClip};\n}`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={customClip}
      onInputChange={setCustomClip}
      output={css}
      stats={computeTextStats(css, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CLIP_PRESETS).map(([k, v]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setPreset(k);
                  setCustomClip(v);
                }}
                className={`btn-secondary text-xs capitalize py-1 min-h-[30px] ${preset === k ? 'border-[var(--accent)] text-accent' : ''}`}
              >
                {k}
              </button>
            ))}
          </div>
          <input value={customClip} onChange={(e) => setCustomClip(e.target.value)} className="input-field font-mono text-xs" aria-label="clip-path value" />
          <div className="flex justify-center p-6 rounded-[var(--radius-md)] bg-[var(--surface-0)] border border-[var(--border-subtle)]">
            <div className="w-44 h-44 bg-gradient-to-br from-[#2ee6a6] to-[#7c5cff]" style={{ clipPath: customClip }} />
          </div>
        </div>
      }
      outputPane={<OutputPanel value={css} language="css" filename="clip-path.css" minHeight={300} />}
    />
  );
}

// 8. RESPONSIVE BREAKPOINT TESTER & SCREEN SIZE CHECKER
const BREAKPOINTS = [
  { name: 'sm', width: 640 },
  { name: 'md', width: 768 },
  { name: 'lg', width: 1024 },
  { name: 'xl', width: 1280 },
  { name: '2xl', width: 1536 },
];

export function ResponsiveBreakpointTesterTool({ toolId, slug }: ToolComponentProps) {
  const [width, setWidth] = useState(1024);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});
  const active = BREAKPOINTS.filter((b) => width >= b.width).pop()?.name ?? 'base (<640px)';
  const css = `@media (min-width: ${width}px) {\n  /* Styles active at >= ${width}px (Tailwind: ${active}) */\n}`;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={String(width)}
      onInputChange={(v) => setWidth(Number(v) || 1024)}
      output={css}
      stats={computeTextStats(css, null, true)}
      inputPane={
        <div className="space-y-4 text-xs">
          <label className="space-y-1 block">
            <div className="flex justify-between"><span>Simulated width</span><span className="font-mono text-accent">{width}px ({active})</span></div>
            <input type="range" min={320} max={1920} value={width} onChange={(e) => setWidth(+e.target.value)} className="w-full accent-[var(--accent)]" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[375, 640, 768, 1024, 1280, 1536].map((w) => (
              <button key={w} type="button" onClick={() => setWidth(w)} className="btn-secondary text-xs py-1 min-h-[28px] font-mono">{w}px</button>
            ))}
          </div>
          <ul className="grid sm:grid-cols-2 gap-2 font-mono">
            {BREAKPOINTS.map((b) => (
              <li key={b.name} className={`surface-card p-2.5 flex justify-between ${width >= b.width ? 'border-[var(--accent-border)] text-accent' : 'text-muted'}`}>
                <span>{b.name}</span><span>&gt;= {b.width}px</span>
              </li>
            ))}
          </ul>
        </div>
      }
      outputPane={<OutputPanel value={css} language="css" filename="breakpoints.css" minHeight={260} />}
    />
  );
}

export function ScreenSizeCheckerTool({ toolId, slug }: ToolComponentProps) {
  const [info, setInfo] = useState({ w: 0, h: 0, sw: 0, sh: 0, dpr: 1, p3: false, reducedMotion: false, coarse: false });
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  useEffect(() => {
    const update = () =>
      setInfo({
        w: window.innerWidth,
        h: window.innerHeight,
        sw: window.screen.width,
        sh: window.screen.height,
        dpr: window.devicePixelRatio,
        p3: window.matchMedia('(color-gamut: p3)').matches,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        coarse: window.matchMedia('(pointer: coarse)').matches,
      });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const json = JSON.stringify(info, null, 2);

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={json}
      onInputChange={() => {}}
      output={json}
      stats={computeTextStats(json, null, true)}
      inputPane={
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="surface-card p-4"><p className="text-muted">Viewport</p><p className="text-xl font-mono font-bold text-accent">{info.w} × {info.h}</p></div>
          <div className="surface-card p-4"><p className="text-muted">Screen</p><p className="text-xl font-mono font-bold">{info.sw} × {info.sh}</p></div>
          <div className="surface-card p-4"><p className="text-muted">Device Pixel Ratio</p><p className="text-lg font-mono font-bold">{info.dpr}x</p></div>
          <div className="surface-card p-4"><p className="text-muted">Color Gamut / Pointer</p><p className="text-sm font-mono">{info.p3 ? 'Display-P3' : 'sRGB'} · {info.coarse ? 'Touch' : 'Fine'}</p></div>
        </div>
      }
      outputPane={<OutputPanel value={json} language="json" filename="viewport.json" label="Diagnostics JSON" minHeight={240} />}
    />
  );
}
