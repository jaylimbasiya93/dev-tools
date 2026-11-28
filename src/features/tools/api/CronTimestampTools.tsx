'use client';

import { useEffect, useMemo, useState } from 'react';
import cronstrue from 'cronstrue';
import { CronExpressionParser } from 'cron-parser';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

const CRON_PRESETS = [
  { label: 'Every 5 mins', expr: '*/5 * * * *' },
  { label: 'Hourly', expr: '0 * * * *' },
  { label: 'Daily midnight', expr: '0 0 * * *' },
  { label: 'Weekdays 9 AM', expr: '0 9 * * 1-5' },
  { label: 'Monthly 1st', expr: '0 0 1 * *' },
];

export function explainCronAndNextRuns(expr: string, tz: string, count = 15): {
  description: string;
  runs: string[];
  error?: string;
} {
  const trimmed = expr.trim();
  if (!trimmed) return { description: '', runs: [] };
  try {
    const description = cronstrue.toString(trimmed, { throwExceptionOnParseError: true });
    const interval = CronExpressionParser.parse(trimmed, { tz });
    const runs: string[] = [];
    for (let i = 0; i < count; i++) {
      const next = interval.next().toDate();
      runs.push(
        new Intl.DateTimeFormat('en-CA', {
          timeZone: tz,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(next) + ` (${next.toISOString()})`,
      );
    }
    return { description, runs };
  } catch (e) {
    return {
      description: '',
      runs: [],
      error: e instanceof Error ? e.message : 'Invalid cron expression',
    };
  }
}

export function CronGeneratorTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? '0 9 * * 1-5');
  const [expr, setExpr] = useState(initialInput);
  const [tz, setTz] = useState('UTC');
  const [exportKind, setExportKind] = useState<'runs' | 'gha' | 'k8s'>('runs');
  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const parts = expr.trim().split(/\s+/);
  const updatePart = (idx: number, val: string) => {
    const base = [...parts];
    while (base.length < 5) base.push('*');
    base[idx] = val || '*';
    setExpr(base.slice(0, 6).join(' '));
  };

  const parsed = useMemo(() => explainCronAndNextRuns(expr, tz, 15), [expr, tz]);
  const problems: ToolProblem[] = parsed.error
    ? [{ line: 1, col: 1, severity: 'error', message: parsed.error }]
    : [];

  const outputText =
    exportKind === 'gha'
      ? `on:\n  schedule:\n    - cron: '${expr.trim()}' # ${parsed.description}`
      : exportKind === 'k8s'
        ? `apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: scheduled-job\nspec:\n  schedule: "${expr.trim()}"\n  timeZone: "${tz}"`
        : parsed.runs.join('\n');

  return (
    <ToolShell
      toolId={toolId}
      slug={slug}
      samples={meta?.samples}
      options={options}
      onOptionsChange={setOptions}
      onOptionsReset={resetOptions}
      input={expr}
      onInputChange={setExpr}
      output={outputText}
      problems={problems}
      stats={computeTextStats(outputText, null, !parsed.error)}
      inputPane={
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {CRON_PRESETS.map((p) => (
              <button key={p.expr} type="button" onClick={() => setExpr(p.expr)} className="btn-secondary text-xs py-1 min-h-[28px]">
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-[1fr_180px] gap-2">
            <input
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              aria-label="Cron expression"
              className="input-field font-mono text-base"
            />
            <select aria-label="Timezone" value={tz} onChange={(e) => setTz(e.target.value)} className="input-field text-xs">
              {COMMON_TIMEZONES.map((z) => <option key={z}>{z}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {(['Minute', 'Hour', 'Day', 'Month', 'Weekday'] as const).map((lbl, idx) => (
              <label key={lbl} className="space-y-1">
                <span className="text-[11px] text-muted block">{lbl}</span>
                <input
                  value={parts[idx] ?? '*'}
                  onChange={(e) => updatePart(idx, e.target.value)}
                  className="input-field font-mono text-center py-1 text-xs"
                />
              </label>
            ))}
          </div>

          {parsed.description && (
            <div className="surface-card p-3.5 border-[var(--accent-border)]">
              <p className="text-[11px] font-mono text-muted uppercase">Plain English</p>
              <p className="text-sm font-semibold text-accent mt-0.5">{parsed.description}</p>
            </div>
          )}
        </div>
      }
      outputPane={
        <div className="space-y-3">
          <Tabs
            ariaLabel="Cron output view"
            value={exportKind}
            onChange={setExportKind}
            tabs={[
              { id: 'runs', label: 'Next 15 Runs' },
              { id: 'gha', label: 'GitHub Actions' },
              { id: 'k8s', label: 'K8s CronJob' },
            ]}
          />
          <OutputPanel
            value={outputText}
            language={exportKind === 'runs' ? 'plain' : 'yaml'}
            filename={exportKind === 'runs' ? 'cron-runs.txt' : 'cronjob.yaml'}
            minHeight={260}
          />
        </div>
      }
    />
  );
}

export function parseEpochInput(raw: string, unit: 'auto' | 's' | 'ms' | 'us' | 'ns'): Date | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^-?\d+$/.test(s)) {
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    let resolvedUnit = unit;
    if (resolvedUnit === 'auto') {
      const absLen = s.replace('-', '').length;
      if (absLen >= 17) resolvedUnit = 'ns';
      else if (absLen >= 14) resolvedUnit = 'us';
      else if (absLen >= 11) resolvedUnit = 'ms';
      else resolvedUnit = 's';
    }
    const ms =
      resolvedUnit === 's'
        ? n * 1000
        : resolvedUnit === 'ms'
          ? n
          : resolvedUnit === 'us'
            ? n / 1000
            : n / 1_000_000;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function TimestampConverterTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(slug, meta?.samples[0]?.input ?? '1732800000');
  const [input, setInput] = useState(initialInput);
  const [unit, setUnit] = useState<'auto' | 's' | 'ms' | 'us' | 'ns'>('auto');
  const [tz, setTz] = useState('UTC');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tab, setTab] = useState<'single' | 'batch' | 'math'>('single');
  const [addDays, setAddDays] = useState(7);

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const parsedDate = useMemo(() => parseEpochInput(input, unit), [input, unit]);

  const batchOut = useMemo(() => {
    if (tab !== 'batch') return '';
    return input
      .split(/\r?\n/)
      .map((line) => {
        const t = line.trim();
        if (!t) return '';
        const d = parseEpochInput(t, unit);
        return d ? `${t} -> ${d.toISOString()}` : `${t} -> Invalid timestamp`;
      })
      .join('\n');
  }, [input, tab, unit]);

  const singleSummary = useMemo(() => {
    if (!parsedDate) return '';
    const ms = parsedDate.getTime();
    const sec = Math.floor(ms / 1000);
    const filetime = (BigInt(ms) + 11644473600000n) * 10000n;
    const cocoaSec = sec - 978307200;
    const tzFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      dateStyle: 'full',
      timeStyle: 'long',
    }).format(parsedDate);

    return JSON.stringify(
      {
        iso8601: parsedDate.toISOString(),
        rfc2822: parsedDate.toUTCString(),
        timezone: tzFmt,
        seconds: sec,
        milliseconds: ms,
        microseconds: ms * 1000,
        windowsFiletime: filetime.toString(),
        appleCocoaSeconds: cocoaSec,
      },
      null,
      2,
    );
  }, [parsedDate, tz]);

  const mathResult = useMemo(() => {
    if (!parsedDate) return null;
    return new Date(parsedDate.getTime() + addDays * 86400_000);
  }, [parsedDate, addDays]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Tabs
          ariaLabel="Timestamp mode"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'single', label: 'Convert & Inspect' },
            { id: 'batch', label: 'Batch Lines' },
            { id: 'math', label: 'Date Arithmetic' },
          ]}
        />
        <div className="flex items-center gap-2 font-mono">
          <span className="text-muted">Now: {Math.floor(nowMs / 1000)}s</span>
          <button type="button" onClick={() => setInput(String(Math.floor(Date.now() / 1000)))} className="btn-secondary text-xs py-1 min-h-[28px]">
            Use Now
          </button>
        </div>
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={input}
        onInputChange={setInput}
        output={tab === 'batch' ? batchOut : singleSummary}
        problems={!parsedDate && tab === 'single' && input.trim() ? [{ line: 1, col: 1, severity: 'error', message: 'Unrecognized timestamp or date string.' }] : []}
        stats={computeTextStats(tab === 'batch' ? batchOut : singleSummary, null, Boolean(parsedDate))}
        inputPane={
          <div className="space-y-3 text-xs">
            <div className="grid sm:grid-cols-2 gap-2">
              <select aria-label="Timestamp unit" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} className="input-field py-1.5 text-xs">
                <option value="auto">Auto-detect (s / ms / µs / ns)</option>
                <option value="s">Seconds</option>
                <option value="ms">Milliseconds</option>
                <option value="us">Microseconds</option>
                <option value="ns">Nanoseconds</option>
              </select>
              <select aria-label="Target timezone" value={tz} onChange={(e) => setTz(e.target.value)} className="input-field py-1.5 text-xs">
                {COMMON_TIMEZONES.map((z) => <option key={z}>{z}</option>)}
              </select>
            </div>

            {tab === 'batch' ? (
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={10}
                placeholder="Paste one Unix timestamp or ISO date per line..."
                className="input-field font-mono text-xs"
              />
            ) : (
              <div className="space-y-2.5">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter Unix epoch or ISO 8601 date..."
                  aria-label="Timestamp or date input"
                  className="input-field font-mono text-base"
                />
                <label className="block space-y-1">
                  <span className="text-muted">Or pick local date/time:</span>
                  <input
                    type="datetime-local"
                    onChange={(e) => {
                      if (e.target.value) setInput(String(Math.floor(new Date(e.target.value).getTime() / 1000)));
                    }}
                    className="input-field font-mono text-xs"
                  />
                </label>

                {tab === 'math' && mathResult && (
                  <div className="surface-card p-3 space-y-2">
                    <label className="flex items-center gap-2">
                      <span>Add / Subtract days:</span>
                      <input type="number" value={addDays} onChange={(e) => setAddDays(+e.target.value || 0)} className="input-field w-24 py-1 font-mono" />
                    </label>
                    <p className="font-mono text-accent">{mathResult.toISOString()} ({Math.floor(mathResult.getTime() / 1000)})</p>
                  </div>
                )}
              </div>
            )}
          </div>
        }
        outputPane={
          <OutputPanel
            value={tab === 'batch' ? batchOut : singleSummary}
            language={tab === 'batch' ? 'plain' : 'json'}
            filename={tab === 'batch' ? 'timestamps.txt' : 'timestamp.json'}
            label="Converted Output"
            minHeight={300}
          />
        }
      />
    </div>
  );
}
