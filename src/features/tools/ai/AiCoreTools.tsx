'use client';

import { useEffect, useMemo, useState } from 'react';
import { RotateCcw, ExternalLink } from 'lucide-react';
import llmModelsData from '@/data/llm-models.json';
import type { ToolComponentProps } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { FileDrop } from '@/components/workspace/FileDrop';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

export interface LlmModelSpec {
  id: string;
  name: string;
  provider: string;
  tokenizer: string;
  exactTokenizer: boolean;
  contextWindow: number;
  maxOutputTokens: number;
  inputPer1M: number;
  cachedInputPer1M: number;
  outputPer1M: number;
  modalities: string[];
  sourceUrl: string;
}

const MODELS = llmModelsData.models as LlmModelSpec[];
const PRICE_OVERRIDES_KEY = 'nexatools:llm-price-overrides';

const TOKEN_COLORS = [
  'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'bg-sky-500/20 text-sky-300 border-sky-500/30',
  'bg-amber-500/20 text-amber-300 border-amber-500/30',
  'bg-violet-500/20 text-violet-300 border-violet-500/30',
  'bg-rose-500/20 text-rose-300 border-rose-500/30',
];

export function estimateNonOpenAiTokens(text: string, tokenizer: string): number {
  if (!text) return 0;
  if (tokenizer === 'estimate_chars_div_4') return Math.ceil(text.length / 4);
  if (tokenizer === 'estimate_chars_div_3_8') return Math.ceil(text.length / 3.8);
  return Math.ceil(text.length / 3.7);
}

// 1. TOKEN COUNTER
export function TokenCounterTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'You are a concise code reviewer. Analyze the diff for correctness, edge cases, and security issues.',
  );
  const [text, setText] = useState(initialInput);
  const [modelId, setModelId] = useState(MODELS[0].id);
  const [chatMessagesOverhead, setChatMessagesOverhead] = useState(0);
  const [exactResult, setExactResult] = useState<{
    count: number;
    ids: number[];
    segments: string[];
  } | null>(null);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const model = MODELS.find((m) => m.id === modelId) ?? MODELS[0];

  useEffect(() => {
    let cancelled = false;
    if (!model.exactTokenizer) {
      return;
    }
    (async () => {
      try {
        const { getEncoding } = await import('js-tiktoken');
        const enc = getEncoding(model.tokenizer === 'cl100k_base' ? 'cl100k_base' : 'o200k_base');
        const ids = enc.encode(text);
        const segments = ids.slice(0, 400).map((id) => enc.decode([id]));
        if (!cancelled) {
          setExactResult({ count: ids.length, ids, segments });
        }
      } catch {
        if (!cancelled) setExactResult(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [text, model.exactTokenizer, model.tokenizer]);

  const activeExactResult = model.exactTokenizer ? exactResult : null;
  const rawTokens = activeExactResult
    ? activeExactResult.count
    : estimateNonOpenAiTokens(text, model.tokenizer);
  const totalTokens = rawTokens + chatMessagesOverhead * 4;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const ctxPct = Math.min(100, (totalTokens / model.contextWindow) * 100);
  const estInputCost = (totalTokens / 1_000_000) * model.inputPer1M;

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={text}
      onInputChange={setText}
      output={activeExactResult ? JSON.stringify(activeExactResult.ids) : String(totalTokens)}
      stats={computeTextStats(text, null, true)}
      inputPane={
        <div className="space-y-3 text-xs">
          <div className="grid sm:grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="font-medium block">Target Model</span>
              <select value={modelId} onChange={(e) => setModelId(e.target.value)} className="input-field py-1.5 text-xs">
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.provider}) — {m.exactTokenizer ? 'exact' : 'estimate'}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium block">Chat message turns overhead (+4 tok/msg)</span>
              <input type="number" min={0} max={200} value={chatMessagesOverhead} onChange={(e) => setChatMessagesOverhead(+e.target.value || 0)} className="input-field py-1.5 font-mono text-xs" />
            </label>
          </div>

          <FileDrop onTextLoaded={setText}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              placeholder="Paste prompt, system instructions, JSON, or drop a file..."
              aria-label="Prompt text"
              className="input-field font-mono text-xs"
            />
          </FileDrop>

          {activeExactResult && activeExactResult.segments.length > 0 && (
            <div className="surface-card p-3 space-y-1.5">
              <p className="font-semibold text-foreground">Token Boundaries (first {activeExactResult.segments.length})</p>
              <div className="flex flex-wrap gap-1 font-mono text-[11px] max-h-40 overflow-auto">
                {activeExactResult.segments.map((seg, i) => (
                  <span key={i} className={`px-1 py-0.5 rounded border whitespace-pre ${TOKEN_COLORS[i % TOKEN_COLORS.length]}`}>
                    {seg.replace(/\n/g, '↵')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      }
      outputPane={
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="surface-card p-3">
              <p className="text-muted">Tokens ({model.exactTokenizer ? `Exact · ${model.tokenizer}` : 'Estimate'})</p>
              <p className="text-2xl font-mono font-bold text-accent tabular-nums">{totalTokens.toLocaleString()}</p>
            </div>
            <div className="surface-card p-3">
              <p className="text-muted">Estimated Input Cost</p>
              <p className="text-2xl font-mono font-bold tabular-nums">${estInputCost.toFixed(6)}</p>
            </div>
            <div className="surface-card p-3">
              <p className="text-muted">Chars / Token</p>
              <p className="text-base font-mono font-semibold tabular-nums">{totalTokens ? (text.length / totalTokens).toFixed(2) : '0'}</p>
            </div>
            <div className="surface-card p-3">
              <p className="text-muted">Words / Chars</p>
              <p className="text-base font-mono font-semibold tabular-nums">{words.toLocaleString()} / {text.length.toLocaleString()}</p>
            </div>
          </div>

          <div className="surface-card p-3 space-y-1.5">
            <div className="flex justify-between font-mono text-[11px]">
              <span>Context Window ({model.contextWindow.toLocaleString()} tok)</span>
              <span>{ctxPct.toFixed(2)}%</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--surface-0)] overflow-hidden">
              <div className="h-full bg-[var(--accent)]" style={{ width: `${ctxPct}%` }} />
            </div>
            <p className="text-[11px] text-muted pt-1">
              Model table updated {llmModelsData.lastUpdated}.{' '}
              <a href={model.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
                Provider pricing source
              </a>
            </p>
          </div>

          {exactResult && (
            <OutputPanel value={JSON.stringify(exactResult.ids)} language="json" filename="token-ids.json" label="Token IDs" minHeight={120} />
          )}
        </div>
      }
    />
  );
}

// 2. LLM COST CALCULATOR
export function LlmCostCalculatorTool({ toolId, slug }: ToolComponentProps) {
  const [inputTokens, setInputTokens] = useState(2500);
  const [outputTokens, setOutputTokens] = useState(600);
  const [requestsPerDay, setRequestsPerDay] = useState(5000);
  const [cacheHitRate, setCacheHitRate] = useState(40);
  const [batchDiscount, setBatchDiscount] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'gpt-4o', 'gpt-4o-mini', 'claude-sonnet-4', 'claude-3-5-haiku', 'gemini-2-5-pro', 'gemini-2-5-flash',
  ]);
  const [overrides, setOverrides] = useState<Record<string, { inputPer1M?: number; outputPer1M?: number }>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return JSON.parse(localStorage.getItem(PRICE_OVERRIDES_KEY) || '{}');
    } catch {
      return {};
    }
  });
  const [editingPrices, setEditingPrices] = useState(false);
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const updateOverride = (id: string, field: 'inputPer1M' | 'outputPer1M', val: number) => {
    setOverrides((prev) => {
      const next = { ...prev, [id]: { ...prev[id], [field]: val } };
      try { localStorage.setItem(PRICE_OVERRIDES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const resetOverrides = () => {
    setOverrides({});
    try { localStorage.removeItem(PRICE_OVERRIDES_KEY); } catch { /* ignore */ }
  };

  const rows = useMemo(() => {
    const mult = batchDiscount ? 0.5 : 1;
    const cacheFrac = Math.min(1, Math.max(0, cacheHitRate / 100));
    return selectedIds
      .map((id) => MODELS.find((m) => m.id === id))
      .filter(Boolean)
      .map((m) => {
        const model = m!;
        const inRate = overrides[model.id]?.inputPer1M ?? model.inputPer1M;
        const outRate = overrides[model.id]?.outputPer1M ?? model.outputPer1M;
        const uncachedCost = ((inputTokens * (1 - cacheFrac)) / 1_000_000) * inRate;
        const cachedCost = ((inputTokens * cacheFrac) / 1_000_000) * model.cachedInputPer1M;
        const outCost = (outputTokens / 1_000_000) * outRate;
        const perReq = (uncachedCost + cachedCost + outCost) * mult;
        const perDay = perReq * requestsPerDay;
        const perMonth = perDay * 30;
        return { model, inRate, outRate, perReq, perDay, perMonth };
      });
  }, [selectedIds, overrides, inputTokens, outputTokens, requestsPerDay, cacheHitRate, batchDiscount]);

  const jsonExport = JSON.stringify(
    rows.map((r) => ({ model: r.model.name, perRequestUsd: r.perReq, perDayUsd: r.perDay, perMonthUsd: r.perMonth })),
    null,
    2,
  );

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={jsonExport}
      onInputChange={() => {}}
      output={jsonExport}
      singlePane={
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <label className="space-y-1"><span className="font-medium block">Input tokens / req</span><input type="number" min={0} value={inputTokens} onChange={(e) => setInputTokens(+e.target.value || 0)} className="input-field font-mono text-xs" /></label>
            <label className="space-y-1"><span className="font-medium block">Output tokens / req</span><input type="number" min={0} value={outputTokens} onChange={(e) => setOutputTokens(+e.target.value || 0)} className="input-field font-mono text-xs" /></label>
            <label className="space-y-1"><span className="font-medium block">Requests / day</span><input type="number" min={0} value={requestsPerDay} onChange={(e) => setRequestsPerDay(+e.target.value || 0)} className="input-field font-mono text-xs" /></label>
            <label className="space-y-1"><span className="font-medium block">Cache hit (%)</span><input type="number" min={0} max={100} value={cacheHitRate} onChange={(e) => setCacheHitRate(+e.target.value || 0)} className="input-field font-mono text-xs" /></label>
            <label className="flex items-end pb-2 gap-2 cursor-pointer"><input type="checkbox" checked={batchDiscount} onChange={(e) => setBatchDiscount(e.target.checked)} className="accent-[var(--accent)]" /><span>50% Batch discount</span></label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {MODELS.map((m) => {
                const active = selectedIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) =>
                        prev.includes(m.id) ? prev.filter((x) => x !== m.id) : prev.length < 6 ? [...prev, m.id] : prev,
                      )
                    }
                    className={`px-2 py-1 rounded border text-[11px] cursor-pointer ${
                      active ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)] text-accent font-medium' : 'bg-[var(--surface-0)] border-[var(--border-subtle)] text-muted'
                    }`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setEditingPrices((e) => !e)} className="btn-secondary text-xs py-1 min-h-[28px]">
                {editingPrices ? 'Done Editing Prices' : 'Edit Prices'}
              </button>
              {Object.keys(overrides).length > 0 && (
                <button type="button" onClick={resetOverrides} className="btn-ghost text-xs py-1">
                  <RotateCcw className="w-3 h-3" /> Reset Prices
                </button>
              )}
            </div>
          </div>

          <div className="surface-card overflow-auto">
            <table className="w-full font-mono text-xs">
              <thead className="bg-[var(--surface-2)] text-muted border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="text-left p-2.5">Model</th>
                  <th className="text-right p-2.5">In / 1M</th>
                  <th className="text-right p-2.5">Out / 1M</th>
                  <th className="text-right p-2.5">Per Req</th>
                  <th className="text-right p-2.5">Per Day</th>
                  <th className="text-right p-2.5">Per Month (30d)</th>
                  <th className="text-right p-2.5">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {rows.map((r) => (
                  <tr key={r.model.id} className="hover:bg-[var(--surface-2)]/40">
                    <td className="p-2.5 font-sans font-medium text-foreground">{r.model.name}</td>
                    <td className="p-2.5 text-right tabular-nums">
                      {editingPrices ? (
                        <input type="number" step="0.01" value={r.inRate} onChange={(e) => updateOverride(r.model.id, 'inputPer1M', +e.target.value)} className="input-field w-20 py-0.5 text-right font-mono text-xs" />
                      ) : (
                        `$${r.inRate.toFixed(2)}`
                      )}
                    </td>
                    <td className="p-2.5 text-right tabular-nums">
                      {editingPrices ? (
                        <input type="number" step="0.01" value={r.outRate} onChange={(e) => updateOverride(r.model.id, 'outputPer1M', +e.target.value)} className="input-field w-20 py-0.5 text-right font-mono text-xs" />
                      ) : (
                        `$${r.outRate.toFixed(2)}`
                      )}
                    </td>
                    <td className="p-2.5 text-right tabular-nums">${r.perReq.toFixed(5)}</td>
                    <td className="p-2.5 text-right tabular-nums">${r.perDay.toFixed(2)}</td>
                    <td className="p-2.5 text-right font-semibold text-accent tabular-nums">${r.perMonth.toFixed(2)}</td>
                    <td className="p-2.5 text-right">
                      <a href={r.model.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-muted hover:text-accent inline-flex items-center gap-0.5">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted">
            Reference pricing last updated {llmModelsData.lastUpdated}. {llmModelsData.note}
          </p>
        </div>
      }
      inputPane={<div />}
    />
  );
}
