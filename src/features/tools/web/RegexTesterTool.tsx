'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ToolComponentProps, ToolProblem } from '@/tools/types';
import { getToolMeta } from '@/tools/registry-meta';
import { exportRegexCode, runRegexEngine, type RegexRunResult } from './regexEngine';
import { ToolShell, computeTextStats } from '@/components/workspace/ToolShell';
import { CodeEditor } from '@/components/workspace/CodeEditor';
import { OutputPanel } from '@/components/workspace/OutputPanel';
import { Tabs } from '@/components/ui/Tabs';
import { useInitialToolInput, usePersistentOptions } from '@/hooks/usePersistentState';
import { useWorkerTask } from '@/hooks/useWorkerTask';

const FLAGS = [
  { flag: 'g', label: 'g (global)' },
  { flag: 'i', label: 'i (ignore case)' },
  { flag: 'm', label: 'm (multiline)' },
  { flag: 's', label: 's (dotAll)' },
  { flag: 'u', label: 'u (unicode)' },
  { flag: 'v', label: 'v (unicodeSets)' },
  { flag: 'y', label: 'y (sticky)' },
  { flag: 'd', label: 'd (indices)' },
];

const PATTERN_LIBRARY = [
  { name: 'Named ISO Date', pattern: '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})', flags: 'g', note: 'Matches YYYY-MM-DD' },
  { name: 'Email (practical)', pattern: '^[\\w.+-]+@[\\w-]+\\.[\\w.-]+$', flags: 'i', note: 'Practical form hint; verify via confirmation email' },
  { name: 'HTTP/HTTPS URL', pattern: 'https?:\\/\\/[\\w.-]+(?:\\:[0-9]+)?(?:\\/[\\w./?%&=-]*)?', flags: 'gi', note: 'Matches common web URLs' },
  { name: 'UUID (v1–v8)', pattern: '\\b[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\b', flags: 'gi', note: 'RFC 9562 UUID shape' },
  { name: 'IPv4 Address', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\b', flags: 'g', note: 'Validates 0–255 octets' },
  { name: 'Semver 2.0', pattern: '^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-([0-9A-Za-z.-]+))?(?:\\+([0-9A-Za-z.-]+))?$', flags: 'm', note: 'Semantic version string' },
  { name: 'Hex Color', pattern: '#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b', flags: 'g', note: '3, 4, 6, or 8 hex digits' },
  { name: 'URL Slug', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', flags: 'm', note: 'Lowercase hyphenated slug' },
];

const CODE_LANGS = ['javascript', 'typescript', 'python', 'go', 'kotlin', 'swift', 'java', 'csharp', 'php', 'ruby'];

export default function RegexTesterTool({ toolId, slug }: ToolComponentProps) {
  const meta = getToolMeta(slug);
  const { initialInput } = useInitialToolInput(
    slug,
    meta?.samples[0]?.input ?? 'Build 2026-11-28 succeeded; previous 2026-10-04 archived.',
  );

  const [pattern, setPattern] = useState(
    meta?.samples[0]?.secondaryInput ?? '(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})',
  );
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState(initialInput);
  const [replaceWith, setReplaceWith] = useState('$<day>/$<month>/$<year>');
  const [mode, setMode] = useState<'match' | 'replace' | 'split' | 'multiline'>('match');
  const [rightTab, setRightTab] = useState<'matches' | 'explain' | 'library' | 'code'>('matches');
  const [codeLang, setCodeLang] = useState('typescript');

  const { options, setOptions, resetOptions } = usePersistentOptions(toolId, {});

  const createWorker = useCallback(
    () => new Worker(new URL('@/workers/regex.worker.ts', import.meta.url)),
    [],
  );

  const workerTask = useWorkerTask<
    { pattern: string; flags: string; text: string; replaceWith: string; mode: 'match' | 'replace' | 'split' | 'multiline' },
    RegexRunResult
  >({
    createWorker,
    timeoutMs: 2500,
    fallback: (p) => runRegexEngine(p),
  });

  const [result, setResult] = useState<RegexRunResult>(() =>
    runRegexEngine({ pattern, flags, text, replaceWith, mode }),
  );

  useEffect(() => {
    const t = setTimeout(async () => {
      const res = await workerTask.run({ pattern, flags, text, replaceWith, mode });
      if (res) setResult(res);
    }, 180);
    return () => clearTimeout(t);
  }, [pattern, flags, text, replaceWith, mode, workerTask]);

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : `${prev}${f}`));
  };

  // Highlighted segments for Match mode
  const highlightedParts = useMemo(() => {
    if (!result.matches.length) return [{ text, hit: false, idx: -1 }];
    const parts: { text: string; hit: boolean; idx: number }[] = [];
    let cursor = 0;
    result.matches.forEach((m, idx) => {
      if (m.index > cursor) parts.push({ text: text.slice(cursor, m.index), hit: false, idx: -1 });
      if (m.end > m.index) parts.push({ text: text.slice(m.index, m.end), hit: true, idx });
      cursor = Math.max(cursor, m.end);
    });
    if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false, idx: -1 });
    return parts;
  }, [result.matches, text]);

  const problems: ToolProblem[] = [];
  if (result.error) {
    problems.push({ line: 1, col: 1, severity: 'error', rule: 'regex-syntax', message: result.error });
  }
  if (workerTask.error) {
    problems.push({ line: 1, col: 1, severity: 'error', rule: 'regex-timeout', message: workerTask.error });
  }
  if (result.backtrackingWarning) {
    problems.push({ line: 1, col: 1, severity: 'warning', rule: 'redos-risk', message: result.backtrackingWarning });
  }

  const codeSnippet = useMemo(() => exportRegexCode(pattern, flags, codeLang), [pattern, flags, codeLang]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          ariaLabel="Regex mode"
          value={mode}
          onChange={setMode}
          tabs={[
            { id: 'match', label: 'Match' },
            { id: 'replace', label: 'Replace' },
            { id: 'split', label: 'Split' },
            { id: 'multiline', label: 'Multi-line Pass/Fail' },
          ]}
        />
        <span className="text-[11px] font-mono text-muted">
          Engine: ECMAScript (JS) — PCRE/Python/Go/Java differ on lookbehind & possessive quantifiers
        </span>
      </div>

      {/* Pattern & Flags Bar */}
      <div className="surface-card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[240px] flex items-center rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] px-3 py-1.5 font-mono text-sm">
            <span className="text-muted select-none">/</span>
            <input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="Enter regex pattern..."
              aria-label="Regular expression pattern"
              className="flex-1 bg-transparent px-1.5 text-foreground focus:outline-none"
            />
            <span className="text-muted select-none">/{flags}</span>
          </div>

          <div className="flex flex-wrap gap-1" role="group" aria-label="Regex flags">
            {FLAGS.map((f) => {
              const active = flags.includes(f.flag);
              return (
                <button
                  key={f.flag}
                  type="button"
                  title={f.label}
                  aria-pressed={active}
                  onClick={() => toggleFlag(f.flag)}
                  className={`px-2 py-1 rounded text-xs font-mono border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)] text-accent font-semibold'
                      : 'bg-[var(--surface-0)] border-[var(--border-default)] text-muted hover:text-foreground'
                  }`}
                >
                  {f.flag}
                </button>
              );
            })}
          </div>
        </div>

        {mode === 'replace' && (
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="regex-replace" className="font-medium text-secondary shrink-0">
              Replace with:
            </label>
            <input
              id="regex-replace"
              value={replaceWith}
              onChange={(e) => setReplaceWith(e.target.value)}
              placeholder="Replacement string ($1, $<name>)"
              className="input-field py-1 font-mono text-xs min-h-[32px]"
            />
          </div>
        )}

        {result.backtrackingWarning && (
          <p className="flex items-center gap-2 text-xs text-[var(--warning)]">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
            <span>{result.backtrackingWarning}</span>
          </p>
        )}
      </div>

      <ToolShell
        toolId={toolId}
        slug={slug}
        samples={meta?.samples}
        options={options}
        onOptionsChange={setOptions}
        onOptionsReset={resetOptions}
        input={text}
        onInputChange={setText}
        secondaryInput={pattern}
        onSecondaryInputChange={setPattern}
        output={mode === 'replace' ? result.replaced ?? '' : result.matches.map((m) => m.match).join('\n')}
        problems={problems}
        running={workerTask.status === 'running'}
        onCancelWorker={workerTask.cancel}
        stats={computeTextStats(text, workerTask.durationMs, !result.error)}
        inputPane={
          <div className="space-y-3">
            <div>
              <span className="text-xs font-medium text-secondary block mb-1.5">Test String</span>
              <CodeEditor
                value={text}
                onChange={setText}
                language="plain"
                minHeight={200}
                maxHeight={300}
                ariaLabel="Regex test string"
              />
            </div>

            {mode === 'match' && (
              <div>
                <span className="text-xs font-medium text-secondary block mb-1.5">
                  Highlighted Matches ({result.matches.length})
                </span>
                <pre className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words max-h-48 overflow-auto">
                  {highlightedParts.map((part, i) =>
                    part.hit ? (
                      <mark
                        key={i}
                        className="rounded px-0.5 bg-[var(--accent-subtle)] text-accent border border-[var(--accent-border)]"
                      >
                        {part.text}
                      </mark>
                    ) : (
                      <span key={i}>{part.text}</span>
                    ),
                  )}
                </pre>
              </div>
            )}

            {mode === 'replace' && (
              <OutputPanel
                value={result.replaced ?? ''}
                label="Replaced Output"
                filename="replaced.txt"
                minHeight={160}
              />
            )}

            {mode === 'split' && (
              <div className="surface-card p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-foreground">
                  Split Tokens ({result.splitParts?.length ?? 0})
                </p>
                <ol className="space-y-1 font-mono max-h-44 overflow-auto">
                  {(result.splitParts ?? []).map((p, idx) => (
                    <li key={idx} className="px-2 py-1 rounded bg-[var(--surface-0)] border border-[var(--border-subtle)]">
                      <span className="text-muted mr-2">[{idx}]</span>
                      <span>{JSON.stringify(p)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {mode === 'multiline' && (
              <div className="surface-card p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-foreground">Line-by-Line Match Check</p>
                <ul className="space-y-1 font-mono max-h-48 overflow-auto">
                  {(result.lineTests ?? []).map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[var(--surface-0)]">
                      <span className="truncate">{item.line || '(empty)'}</span>
                      <span className={item.passed ? 'text-[var(--success)] font-semibold' : 'text-[var(--danger)]'}>
                        {item.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        }
        outputPane={
          <div className="space-y-3 text-xs">
            <Tabs
              ariaLabel="Regex inspector tabs"
              value={rightTab}
              onChange={setRightTab}
              tabs={[
                { id: 'matches', label: 'Groups', badge: result.matches.length },
                { id: 'explain', label: 'Explain' },
                { id: 'library', label: 'Patterns' },
                { id: 'code', label: 'Code Export' },
              ]}
            />

            {rightTab === 'matches' && (
              <div className="surface-card p-3 max-h-[380px] overflow-auto space-y-2">
                {result.matches.length === 0 ? (
                  <p className="text-muted">No matches in test string.</p>
                ) : (
                  result.matches.slice(0, 100).map((m, idx) => (
                    <div key={idx} className="rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--surface-0)] p-2 space-y-1 font-mono">
                      <div className="flex justify-between text-[11px] text-muted">
                        <span>Match #{idx + 1}</span>
                        <span>idx {m.index}..{m.end}</span>
                      </div>
                      <p className="text-accent break-all">{JSON.stringify(m.match)}</p>
                      {m.groups.length > 0 && (
                        <div className="text-[11px] text-secondary space-y-0.5 pt-1 border-t border-[var(--border-subtle)]">
                          {m.groups.map((g, gi) => (
                            <p key={gi}>${gi + 1}: {JSON.stringify(g)}</p>
                          ))}
                          {Object.entries(m.namedGroups).map(([k, v]) => (
                            <p key={k}>&lt;{k}&gt;: {JSON.stringify(v)}</p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {rightTab === 'explain' && (
              <div className="surface-card p-3 max-h-[380px] overflow-auto">
                {result.explanation.length === 0 ? (
                  <p className="text-muted">Enter a valid regex to inspect its AST token breakdown.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)]">
                    {result.explanation.map((tok, idx) => (
                      <li key={idx} className="py-1.5 flex items-center justify-between gap-3">
                        <code className="font-mono text-accent bg-[var(--surface-0)] px-1.5 py-0.5 rounded">{tok.raw}</code>
                        <span className="text-secondary text-right">{tok.meaning}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {rightTab === 'library' && (
              <div className="surface-card p-2 max-h-[380px] overflow-auto divide-y divide-[var(--border-subtle)]">
                {PATTERN_LIBRARY.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setPattern(item.pattern);
                      setFlags(item.flags);
                    }}
                    className="w-full text-left p-2 hover:bg-[var(--surface-2)] rounded cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">{item.name}</span>
                      <span className="font-mono text-[10px] text-muted">/{item.flags}</span>
                    </div>
                    <p className="font-mono text-[11px] text-accent truncate">{item.pattern}</p>
                    <p className="text-[11px] text-muted">{item.note}</p>
                  </button>
                ))}
              </div>
            )}

            {rightTab === 'code' && (
              <div className="space-y-2">
                <select
                  aria-label="Export language"
                  value={codeLang}
                  onChange={(e) => setCodeLang(e.target.value)}
                  className="input-field py-1.5 text-xs min-h-[34px]"
                >
                  {CODE_LANGS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <OutputPanel value={codeSnippet} language="javascript" filename={`regex.${codeLang}.txt`} minHeight={260} />
              </div>
            )}
          </div>
        }
      />
    </div>
  );
}
