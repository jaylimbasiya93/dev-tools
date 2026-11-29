'use client';

import { Download, Upload, Trash2, RotateCcw } from 'lucide-react';
import {
  useSettingsStore,
  type AccentPreset,
  type EditorFont,
  type IndentOption,
  type ThemePreference,
  type UserSettings,
} from '@/stores/settingsStore';
import { useToolStore } from '@/stores/toolStore';
import { clearToolHistory } from '@/lib/storage/historyDb';
import { downloadText } from '@/lib/download';
import { toast } from '@/stores/toastStore';

const ACCENTS: { id: AccentPreset; label: string; swatch: string }[] = [
  { id: 'mint', label: 'Mint', swatch: '#2ee6a6' },
  { id: 'cyan', label: 'Cyan', swatch: '#22d3ee' },
  { id: 'indigo', label: 'Indigo', swatch: '#818cf8' },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b' },
  { id: 'rose', label: 'Rose', swatch: '#fb7185' },
];

export default function SettingsPage() {
  const settings = useSettingsStore();
  const clearAllToolData = useToolStore((s) => s.clearAllToolData);
  const presets = useToolStore((s) => s.presets);

  const handleExportAll = () => {
    const bundle = {
      settings: {
        theme: settings.theme,
        accent: settings.accent,
        editorFont: settings.editorFont,
        editorFontSize: settings.editorFontSize,
        ligatures: settings.ligatures,
        lineWrap: settings.lineWrap,
        indentDefault: settings.indentDefault,
        vimMode: settings.vimMode,
        historyEnabled: settings.historyEnabled,
        reduceMotion: settings.reduceMotion,
        highContrast: settings.highContrast,
      },
      presets,
    };
    downloadText(JSON.stringify(bundle, null, 2), 'nexatools-backup.json', 'application/json');
  };

  const handleImportAll = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { settings?: Partial<UserSettings> };
      if (parsed.settings) settings.importSettings(parsed.settings);
      toast.success('Settings imported');
    } catch {
      toast.error('Invalid settings JSON file');
    }
    e.target.value = '';
  };

  const handleClearEverything = async () => {
    clearAllToolData();
    await clearToolHistory();
    settings.resetSettings();
    localStorage.clear();
    toast.success('All local settings, tabs, presets, and history cleared');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <header className="space-y-1.5 border-b border-[var(--border-subtle)] pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Global Settings</h1>
        <p className="text-sm text-secondary">
          Stored strictly in your browser. Export or reset at any time.
        </p>
      </header>

      {/* Appearance */}
      <section className="surface-card p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-foreground">Appearance & Accessibility</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="space-y-1">
            <span className="font-medium block">Theme</span>
            <select
              value={settings.theme}
              onChange={(e) => settings.setSetting('theme', e.target.value as ThemePreference)}
              className="input-field py-1.5 text-xs"
            >
              <option value="dark">Dark (default)</option>
              <option value="light">Light</option>
              <option value="system">System preference</option>
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="font-medium block">Accent color</span>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => settings.setSetting('accent', a.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                    settings.accent === a.id
                      ? 'border-[var(--accent)] bg-[var(--accent-subtle)] text-foreground font-semibold'
                      : 'border-[var(--border-default)] bg-[var(--surface-0)] text-muted'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: a.swatch }} />
                  <span>{a.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.reduceMotion}
              onChange={(e) => settings.setSetting('reduceMotion', e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>Reduce motion</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.highContrast}
              onChange={(e) => settings.setSetting('highContrast', e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>High-contrast borders & muted text</span>
          </label>
        </div>
      </section>

      {/* Editor Defaults */}
      <section className="surface-card p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-foreground">Code Editor Defaults</h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <label className="space-y-1">
            <span className="font-medium block">Font family</span>
            <select
              value={settings.editorFont}
              onChange={(e) => settings.setSetting('editorFont', e.target.value as EditorFont)}
              className="input-field py-1.5 text-xs"
            >
              <option value="jetbrains">JetBrains Mono</option>
              <option value="system">System monospace</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium block">Font size ({settings.editorFontSize}px)</span>
            <input
              type="range"
              min={11}
              max={18}
              value={settings.editorFontSize}
              onChange={(e) => settings.setSetting('editorFontSize', +e.target.value)}
              className="w-full accent-[var(--accent)] mt-2"
            />
          </label>

          <label className="space-y-1">
            <span className="font-medium block">Default indent</span>
            <select
              value={settings.indentDefault}
              onChange={(e) => settings.setSetting('indentDefault', e.target.value as IndentOption)}
              className="input-field py-1.5 text-xs"
            >
              <option value="2">2 spaces</option>
              <option value="4">4 spaces</option>
              <option value="tab">Tab</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.lineWrap}
              onChange={(e) => settings.setSetting('lineWrap', e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>Word wrap by default</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.ligatures}
              onChange={(e) => settings.setSetting('ligatures', e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>Font ligatures</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.vimMode}
              onChange={(e) => settings.setSetting('vimMode', e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>Vim keybindings preference</span>
          </label>
        </div>
      </section>

      {/* Data & History */}
      <section className="surface-card p-5 space-y-4 text-xs">
        <h2 className="text-sm font-semibold text-foreground">Local History & Backup</h2>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.historyEnabled}
            onChange={(e) => settings.setSetting('historyEnabled', e.target.checked)}
            className="accent-[var(--accent)]"
          />
          <span>Save non-sensitive tool runs locally in IndexedDB (last 50 per tool)</span>
        </label>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <button type="button" onClick={handleExportAll} className="btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" /> Export Settings & Presets
          </button>
          <label className="btn-secondary text-xs cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON
            <input type="file" accept="application/json" className="hidden" onChange={handleImportAll} />
          </label>
          <button type="button" onClick={() => settings.resetSettings()} className="btn-ghost text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Reset Settings
          </button>
          <button
            type="button"
            onClick={() => void handleClearEverything()}
            className="btn-secondary text-xs text-[var(--danger)] ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All Local Data
          </button>
        </div>
      </section>
    </div>
  );
}
