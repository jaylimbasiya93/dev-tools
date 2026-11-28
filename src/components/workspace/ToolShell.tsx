'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Play,
  SlidersHorizontal,
  History,
  Share2,
  Trash2,
  Plus,
  X,
  Columns2,
  Rows2,
  Check,
  ShieldCheck,
  Wifi,
  ChevronDown,
  ArrowLeftRight,
  Loader2,
  Square,
} from 'lucide-react';
import type { OptionFieldMeta, Sample, ToolProblem } from '@/tools/types';
import { OptionsPanel } from './OptionsPanel';
import { ProblemsPanel } from './ProblemsPanel';
import { FilePickerButton } from './FileDrop';
import { ResizableSplit } from '@/components/ui/ResizableSplit';
import { useToolHistory } from '@/hooks/usePersistentState';
import { useToolStore, type ToolDocumentTab } from '@/stores/toolStore';
import { encodeSharedState } from '@/lib/share-state';
import { copyToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/utils';

export interface ToolStats {
  chars: number;
  lines: number;
  bytes: number;
  timeMs?: number | null;
  valid?: boolean | null;
  sizeDelta?: string;
}

interface ToolShellProps<TOpts extends Record<string, unknown>> {
  toolId: string;
  slug: string;
  usesNetwork?: boolean;
  networkNote?: string;
  sensitive?: boolean;
  samples?: Sample[];
  optionFields?: OptionFieldMeta[];
  options?: TOpts;
  onOptionsChange?: (next: TOpts) => void;
  onOptionsReset?: () => void;
  input: string;
  onInputChange: (val: string) => void;
  secondaryInput?: string;
  onSecondaryInputChange?: (val: string) => void;
  output?: string;
  mode?: string;
  autoRun?: boolean;
  onAutoRunChange?: (val: boolean) => void;
  onRun?: () => void;
  onFormat?: () => void;
  onSwap?: () => void;
  onAutoFix?: () => void;
  autoFixLabel?: string;
  problems?: ToolProblem[];
  onJumpToProblem?: (line: number, col: number) => void;
  stats?: ToolStats;
  running?: boolean;
  progress?: number;
  onCancelWorker?: () => void;
  primaryActions?: ReactNode;
  inputPane: ReactNode;
  outputPane?: ReactNode;
  singlePane?: ReactNode;
  acceptFile?: string;
}

export function computeTextStats(text: string, timeMs?: number | null, valid?: boolean | null, compareFrom?: string): ToolStats {
  const bytes = new TextEncoder().encode(text).length;
  const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
  let sizeDelta: string | undefined;
  if (compareFrom && compareFrom.length > 0 && text.length > 0) {
    const origBytes = new TextEncoder().encode(compareFrom).length;
    if (origBytes > 0) {
      const pct = Math.round(((bytes - origBytes) / origBytes) * 100);
      sizeDelta = `${pct > 0 ? '+' : ''}${pct}%`;
    }
  }
  return { chars: text.length, lines, bytes, timeMs, valid, sizeDelta };
}

export function ToolShell<TOpts extends Record<string, unknown>>({
  toolId,
  slug,
  usesNetwork = false,
  networkNote,
  sensitive = false,
  samples = [],
  optionFields = [],
  options,
  onOptionsChange,
  onOptionsReset,
  input,
  onInputChange,
  secondaryInput,
  onSecondaryInputChange,
  output = '',
  mode,
  autoRun = true,
  onAutoRunChange,
  onRun,
  onFormat,
  onSwap,
  onAutoFix,
  autoFixLabel,
  problems = [],
  onJumpToProblem,
  stats,
  running = false,
  progress = 0,
  onCancelWorker,
  primaryActions,
  inputPane,
  outputPane,
  singlePane,
  acceptFile,
}: ToolShellProps<TOpts>) {
  const [showOptions, setShowOptions] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [includeInputInShare, setIncludeInputInShare] = useState(false);
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [mobileTab, setMobileTab] = useState<'input' | 'output' | 'options'>('input');
  const [historySearch, setHistorySearch] = useState('');

  // Multi-tab documents persisted in toolStore
  const storedTabs = useToolStore((s) => s.tabs[toolId]);
  const storedActiveTabId = useToolStore((s) => s.activeTab[toolId]);
  const setStoredTabs = useToolStore((s) => s.setTabs);
  const setStoredActiveTab = useToolStore((s) => s.setActiveTab);

  const tabs: ToolDocumentTab[] = useMemo(() => {
    if (storedTabs && storedTabs.length > 0) return storedTabs;
    return [{ id: 'tab-1', title: 'Document 1', input, secondaryInput }];
  }, [storedTabs, input, secondaryInput]);

  const activeTabId = storedActiveTabId && tabs.some((t) => t.id === storedActiveTabId)
    ? storedActiveTabId
    : tabs[0].id;

  const history = useToolHistory(toolId, sensitive);

  // Sync active tab input edits back to tab store
  const handleTabSwitch = (tabId: string) => {
    const updated = tabs.map((t) =>
      t.id === activeTabId ? { ...t, input, secondaryInput } : t,
    );
    setStoredTabs(toolId, updated, tabId);
    const target = updated.find((t) => t.id === tabId);
    if (target) {
      onInputChange(target.input);
      if (onSecondaryInputChange && target.secondaryInput !== undefined) {
        onSecondaryInputChange(target.secondaryInput);
      }
    }
  };

  const handleAddTab = () => {
    const id = `tab-${Date.now().toString(36)}`;
    const updated = [
      ...tabs.map((t) => (t.id === activeTabId ? { ...t, input, secondaryInput } : t)),
      { id, title: `Document ${tabs.length + 1}`, input: '' },
    ];
    setStoredTabs(toolId, updated, id);
    onInputChange('');
  };

  const handleCloseTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    const filtered = tabs.filter((t) => t.id !== tabId);
    const nextActive = tabId === activeTabId ? filtered[0].id : activeTabId;
    setStoredTabs(toolId, filtered, nextActive);
    setStoredActiveTab(toolId, nextActive);
    const target = filtered.find((t) => t.id === nextActive);
    if (target) onInputChange(target.input);
  };

  // Global tool workspace keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === 'Enter' && onRun) {
        e.preventDefault();
        onRun();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'c' && output) {
        e.preventDefault();
        void copyToClipboard(output, 'Copied output');
      } else if (e.shiftKey && e.altKey && e.key.toLowerCase() === 'f' && onFormat) {
        e.preventDefault();
        onFormat();
      } else if (mod && e.key === ',') {
        e.preventDefault();
        setShowOptions((o) => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onRun, onFormat, output]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return history.entries;
    return history.entries.filter(
      (h) => h.inputPreview.toLowerCase().includes(q) || h.outputPreview.toLowerCase().includes(q),
    );
  }, [history.entries, historySearch]);

  const handleCopyShareLink = async () => {
    const hash = encodeSharedState(
      { options, mode, input },
      includeInputInShare,
    );
    const url = `${window.location.origin}/tools/${slug}${hash}`;
    await copyToClipboard(url, includeInputInShare ? 'Copied link with input' : 'Copied options link');
    setShowShare(false);
  };

  return (
    <div className="surface-card overflow-hidden">
      {/* Multi-tab bar + Network / Local trust indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-0)]/60 text-xs">
        <div className="flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                className={cn(
                  'inline-flex items-center gap-1 rounded-[var(--radius-xs)] border px-2.5 py-1 text-[11px] transition-colors',
                  active
                    ? 'bg-[var(--surface-2)] border-[var(--border-default)] text-foreground font-medium'
                    : 'bg-transparent border-transparent text-muted hover:text-foreground',
                )}
              >
                <button
                  type="button"
                  onClick={() => handleTabSwitch(tab.id)}
                  className="cursor-pointer whitespace-nowrap"
                >
                  {tab.title}
                </button>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleCloseTab(tab.id)}
                    aria-label={`Close ${tab.title}`}
                    className="text-muted hover:text-foreground cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleAddTab}
            title="New document tab"
            aria-label="New document tab"
            className="btn-ghost p-1 min-h-[26px]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {usesNetwork ? (
            <span
              className="badge badge-warning"
              title={networkNote ?? 'This tool sends requests to the target endpoint you specify.'}
            >
              <Wifi className="w-3 h-3" aria-hidden />
              <span>Uses network</span>
            </span>
          ) : (
            <span className="badge badge-accent" title="All data is processed strictly inside your browser.">
              <ShieldCheck className="w-3 h-3" aria-hidden />
              <span>Runs locally</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-1)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {primaryActions}

          {onRun && (
            <button
              type="button"
              onClick={onRun}
              disabled={running}
              className="btn-primary text-xs min-h-[34px]"
              title="Run (Ctrl/Cmd + Enter)"
            >
              {running ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden />
              )}
              <span>Run</span>
            </button>
          )}

          {running && onCancelWorker && (
            <button
              type="button"
              onClick={onCancelWorker}
              className="btn-secondary text-xs min-h-[34px] text-[var(--danger)]"
            >
              <Square className="w-3 h-3" aria-hidden />
              <span>Cancel {progress > 0 ? `${progress}%` : ''}</span>
            </button>
          )}

          {onAutoRunChange && (
            <label className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-secondary cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoRun}
                onChange={(e) => onAutoRunChange(e.target.checked)}
                className="accent-[var(--accent)] cursor-pointer"
              />
              <span>Auto</span>
            </label>
          )}

          {samples.length > 0 && (
            <div className="relative">
              <select
                aria-label="Load sample"
                defaultValue=""
                onChange={(e) => {
                  const found = samples.find((s) => s.id === e.target.value);
                  if (found) {
                    onInputChange(found.input);
                    if (onSecondaryInputChange && found.secondaryInput !== undefined) {
                      onSecondaryInputChange(found.secondaryInput);
                    }
                    if (found.options && options && onOptionsChange) {
                      onOptionsChange({ ...options, ...found.options } as TOpts);
                    }
                  }
                  e.target.value = '';
                }}
                className="appearance-none btn-secondary text-xs pr-7 min-h-[34px]"
              >
                <option value="" disabled>
                  Load sample…
                </option>
                {samples.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            </div>
          )}

          <FilePickerButton onTextLoaded={(text) => onInputChange(text)} accept={acceptFile} label="File" />

          {onSwap && (
            <button type="button" onClick={onSwap} className="btn-ghost text-xs" title="Swap input and output">
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden />
              <span className="hidden sm:inline">Swap</span>
            </button>
          )}

          {input && (
            <button
              type="button"
              onClick={() => onInputChange('')}
              className="btn-ghost text-xs text-muted hover:text-[var(--danger)]"
              title="Clear input"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 relative">
          {outputPane && (
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'horizontal' ? 'vertical' : 'horizontal'))}
              className="hidden lg:inline-flex btn-ghost text-xs"
              title="Toggle split orientation"
              aria-label="Toggle split orientation"
            >
              {orientation === 'horizontal' ? (
                <Rows2 className="w-3.5 h-3.5" aria-hidden />
              ) : (
                <Columns2 className="w-3.5 h-3.5" aria-hidden />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowHistory((h) => !h);
              setShowOptions(false);
              setShowShare(false);
            }}
            aria-expanded={showHistory}
            className={cn(
              'btn-ghost text-xs',
              showHistory && 'bg-[var(--accent-subtle)] text-accent',
            )}
          >
            <History className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden sm:inline">History</span>
          </button>

          {optionFields.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowOptions((o) => !o);
                setShowHistory(false);
                setShowShare(false);
              }}
              aria-expanded={showOptions}
              title="Options (Ctrl/Cmd + ,)"
              className={cn(
                'btn-secondary text-xs min-h-[34px]',
                showOptions && 'border-[var(--accent)] text-accent',
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden />
              <span>Options</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowShare((s) => !s)}
            aria-expanded={showShare}
            className="btn-ghost text-xs"
          >
            <Share2 className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden sm:inline">Share</span>
          </button>

          {showShare && (
            <div className="absolute right-0 top-full mt-2 z-30 w-72 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--surface-2)] p-3 shadow-xl space-y-2.5 text-xs">
              <p className="font-semibold text-foreground">Share tool link</p>
              <label className="flex items-start gap-2 cursor-pointer text-secondary">
                <input
                  type="checkbox"
                  checked={includeInputInShare}
                  onChange={(e) => setIncludeInputInShare(e.target.checked)}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>Include current input in URL hash (off by default for privacy)</span>
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowShare(false)} className="btn-ghost text-xs">
                  Cancel
                </button>
                <button type="button" onClick={() => void handleCopyShareLink()} className="btn-primary text-xs">
                  Copy link
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile segmented switcher (touch target >= 44px) */}
      {(outputPane || optionFields.length > 0) && (
        <div className="flex lg:hidden border-b border-[var(--border-subtle)] bg-[var(--surface-0)] p-1 gap-1">
          {(['input', ...(outputPane ? ['output'] : []), ...(optionFields.length > 0 ? ['options'] : [])] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMobileTab(tab as 'input' | 'output' | 'options')}
                className={cn(
                  'flex-1 min-h-[44px] rounded-[var(--radius-sm)] text-xs font-semibold capitalize cursor-pointer transition-colors',
                  mobileTab === tab
                    ? 'bg-[var(--surface-2)] text-foreground'
                    : 'text-muted hover:text-foreground',
                )}
              >
                {tab}
              </button>
            ),
          )}
        </div>
      )}

      {/* Workspace Body + Collapsible Right Drawer */}
      <div className="flex flex-col lg:flex-row">
        <div className="flex-1 min-w-0 p-3 space-y-3">
          {singlePane ? (
            <div className={cn(mobileTab === 'options' && 'hidden lg:block')}>{singlePane}</div>
          ) : outputPane ? (
            <>
              <div className="hidden lg:block">
                <ResizableSplit
                  orientation={orientation}
                  left={inputPane}
                  right={outputPane}
                />
              </div>
              <div className="lg:hidden">
                {mobileTab === 'input' && inputPane}
                {mobileTab === 'output' && outputPane}
              </div>
            </>
          ) : (
            <div className={cn(mobileTab === 'options' && 'hidden lg:block')}>{inputPane}</div>
          )}

          {/* Mobile options pane */}
          {mobileTab === 'options' && optionFields.length > 0 && options && onOptionsChange && onOptionsReset && (
            <div className="lg:hidden p-1">
              <OptionsPanel
                toolId={toolId}
                fields={optionFields}
                values={options}
                onChange={onOptionsChange}
                onReset={onOptionsReset}
              />
            </div>
          )}

          <ProblemsPanel
            problems={problems}
            onJump={onJumpToProblem}
            onAutoFix={onAutoFix}
            autoFixLabel={autoFixLabel}
          />
        </div>

        {/* Desktop Collapsible Options Drawer */}
        {showOptions && optionFields.length > 0 && options && onOptionsChange && onOptionsReset && (
          <aside className="hidden lg:block w-72 shrink-0 border-l border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 overflow-y-auto max-h-[680px]">
            <OptionsPanel
              toolId={toolId}
              fields={optionFields}
              values={options}
              onChange={onOptionsChange}
              onReset={onOptionsReset}
            />
          </aside>
        )}

        {/* History Drawer */}
        {showHistory && (
          <aside className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 space-y-3 text-xs max-h-[680px] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
              <span className="font-semibold text-foreground">Local History (Last 50)</span>
              {history.entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => void history.clear()}
                  className="btn-ghost text-[11px] text-[var(--danger)] px-2 py-1"
                >
                  Clear all
                </button>
              )}
            </div>

            {sensitive && !history.sensitiveOptIn && (
              <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--surface-0)] p-3 space-y-2">
                <p className="text-secondary leading-relaxed">
                  History is disabled by default for sensitive security/token tools.
                </p>
                <label className="flex items-center gap-2 cursor-pointer font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={history.sensitiveOptIn}
                    onChange={(e) => history.setSensitiveOptIn(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Save history locally</span>
                </label>
              </div>
            )}

            {history.enabled && (
              <>
                <input
                  type="search"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search saved runs..."
                  className="input-field py-1.5 text-xs min-h-[32px]"
                />
                {filteredHistory.length === 0 ? (
                  <p className="text-muted py-4 text-center">No saved runs yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {filteredHistory.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--surface-0)] p-2 hover:border-[var(--border-strong)]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-muted mb-1">
                          <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                          <button
                            type="button"
                            onClick={() => void history.remove(item.id)}
                            aria-label="Delete history entry"
                            className="hover:text-[var(--danger)] cursor-pointer"
                          >
                            <X className="w-3 h-3" aria-hidden />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onInputChange(item.input);
                            if (item.options && options && onOptionsChange) {
                              onOptionsChange({ ...options, ...item.options } as TOpts);
                            }
                          }}
                          className="w-full text-left font-mono text-[11px] text-foreground truncate hover:text-accent cursor-pointer"
                        >
                          {item.inputPreview || '(empty)'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </aside>
        )}
      </div>

      {/* Status Bar */}
      <footer
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t border-[var(--border-subtle)] bg-[var(--surface-0)]/70 font-mono text-[11px] text-muted tabular-nums"
      >
        <div className="flex flex-wrap items-center gap-3">
          {stats && (
            <>
              <span>{stats.chars.toLocaleString()} chars</span>
              <span>{stats.lines.toLocaleString()} lines</span>
              <span>{stats.bytes.toLocaleString()} B</span>
              {stats.sizeDelta && (
                <span className="text-accent font-medium">{stats.sizeDelta} size</span>
              )}
              {stats.timeMs !== null && stats.timeMs !== undefined && (
                <span>{stats.timeMs} ms</span>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          {stats?.valid === true && (
            <span className="inline-flex items-center gap-1 text-[var(--success)] font-medium">
              <Check className="w-3 h-3" aria-hidden />
              Valid
            </span>
          )}
          {stats?.valid === false && (
            <span className="text-[var(--danger)] font-medium">
              Invalid ({problems.length || 1})
            </span>
          )}
          {history.enabled && input.trim() && onRun && (
            <button
              type="button"
              onClick={() => void history.recordRun(input, output, options)}
              className="text-muted hover:text-foreground cursor-pointer underline decoration-dotted"
            >
              Save snapshot
            </button>
          )}
          <span className="hidden md:inline text-muted/70">
            ⌘↵ Run · ⇧⌥F Format · ⌘, Options
          </span>
        </div>
      </footer>
    </div>
  );
}
