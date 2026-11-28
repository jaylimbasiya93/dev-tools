'use client';

import { useState } from 'react';
import { RotateCcw, BookmarkPlus, Trash2, Download, Upload } from 'lucide-react';
import type { OptionFieldMeta } from '@/tools/types';
import { useToolStore } from '@/stores/toolStore';
import { toast } from '@/stores/toastStore';
import { downloadText } from '@/lib/download';

interface OptionsPanelProps<T extends Record<string, unknown>> {
  toolId: string;
  fields: OptionFieldMeta[];
  values: T;
  onChange: (next: T) => void;
  onReset: () => void;
}

export function OptionsPanel<T extends Record<string, unknown>>({
  toolId,
  fields,
  values,
  onChange,
  onReset,
}: OptionsPanelProps<T>) {
  const presets = useToolStore((s) => s.presets[toolId] ?? []);
  const savePreset = useToolStore((s) => s.savePreset);
  const deletePreset = useToolStore((s) => s.deletePreset);
  const [presetName, setPresetName] = useState('');

  const updateField = (key: string, val: unknown) => {
    onChange({ ...values, [key]: val });
  };

  const handleSavePreset = () => {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    savePreset(toolId, trimmed, values);
    setPresetName('');
    toast.success(`Saved preset "${trimmed}"`);
  };

  const handleImportPresets = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { name?: string; options?: Record<string, unknown> }[];
      if (!Array.isArray(parsed)) throw new Error('Expected preset array');
      for (const item of parsed) {
        if (item.name && item.options) savePreset(toolId, item.name, item.options);
      }
      toast.success('Imported presets');
    } catch {
      toast.error('Invalid preset JSON file');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
        <span className="font-semibold text-foreground">Options</span>
        <button
          type="button"
          onClick={onReset}
          className="btn-ghost text-[11px] px-2 py-1"
          title="Reset to defaults"
        >
          <RotateCcw className="w-3 h-3" aria-hidden />
          <span>Reset</span>
        </button>
      </div>

      <div className="space-y-3">
        {fields.map((field) => {
          const val = values[field.key] ?? field.defaultValue;

          if (field.type === 'boolean') {
            return (
              <label
                key={field.key}
                className="flex items-start justify-between gap-3 cursor-pointer select-none py-1"
              >
                <div>
                  <span className="text-foreground font-medium block">{field.label}</span>
                  {field.description && (
                    <span className="text-[11px] text-muted block">{field.description}</span>
                  )}
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => updateField(field.key, e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)] rounded cursor-pointer"
                />
              </label>
            );
          }

          if (field.type === 'select') {
            return (
              <label key={field.key} className="block space-y-1">
                <span className="text-foreground font-medium block">{field.label}</span>
                <select
                  value={String(val ?? '')}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="input-field py-1.5 text-xs min-h-[34px]"
                >
                  {field.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            );
          }

          if (field.type === 'radio') {
            return (
              <fieldset key={field.key} className="space-y-1.5">
                <legend className="text-foreground font-medium">{field.label}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {field.options?.map((o) => {
                    const active = String(val) === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => updateField(field.key, o.value)}
                        className={`px-2.5 py-1 rounded-[var(--radius-xs)] border text-[11px] cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--accent-subtle)] border-[var(--accent-border)] text-accent font-medium'
                            : 'bg-[var(--surface-0)] border-[var(--border-default)] text-muted hover:text-foreground'
                        }`}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          }

          if (field.type === 'slider') {
            return (
              <label key={field.key} className="block space-y-1">
                <div className="flex justify-between">
                  <span className="text-foreground font-medium">{field.label}</span>
                  <span className="font-mono text-muted tabular-nums">{String(val)}</span>
                </div>
                <input
                  type="range"
                  min={field.min ?? 0}
                  max={field.max ?? 100}
                  step={field.step ?? 1}
                  value={Number(val ?? field.defaultValue)}
                  onChange={(e) => updateField(field.key, Number(e.target.value))}
                  className="w-full accent-[var(--accent)] cursor-pointer"
                />
              </label>
            );
          }

          if (field.type === 'number') {
            return (
              <label key={field.key} className="block space-y-1">
                <span className="text-foreground font-medium block">{field.label}</span>
                <input
                  type="number"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={Number(val ?? field.defaultValue)}
                  onChange={(e) => updateField(field.key, Number(e.target.value))}
                  className="input-field py-1.5 text-xs min-h-[34px] tabular-nums"
                />
              </label>
            );
          }

          if (field.type === 'color') {
            return (
              <label key={field.key} className="flex items-center justify-between gap-2">
                <span className="text-foreground font-medium">{field.label}</span>
                <input
                  type="color"
                  value={String(val ?? '#10b981')}
                  onChange={(e) => updateField(field.key, e.target.value)}
                  className="h-7 w-12 rounded border border-[var(--border-default)] bg-transparent cursor-pointer"
                />
              </label>
            );
          }

          return (
            <label key={field.key} className="block space-y-1">
              <span className="text-foreground font-medium block">{field.label}</span>
              <input
                type="text"
                value={String(val ?? '')}
                onChange={(e) => updateField(field.key, e.target.value)}
                className="input-field py-1.5 text-xs min-h-[34px]"
              />
            </label>
          );
        })}
      </div>

      {/* Presets Section */}
      <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-foreground">Presets</span>
          <div className="flex items-center gap-1">
            {presets.length > 0 && (
              <button
                type="button"
                title="Export presets"
                onClick={() =>
                  downloadText(JSON.stringify(presets, null, 2), `${toolId}-presets.json`, 'application/json')
                }
                className="btn-ghost p-1"
              >
                <Download className="w-3.5 h-3.5" aria-hidden />
              </button>
            )}
            <label title="Import presets JSON" className="btn-ghost p-1 cursor-pointer">
              <Upload className="w-3.5 h-3.5" aria-hidden />
              <input type="file" accept="application/json" className="hidden" onChange={handleImportPresets} />
            </label>
          </div>
        </div>

        <div className="flex gap-1.5">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name..."
            className="input-field py-1 text-xs min-h-[32px]"
          />
          <button
            type="button"
            onClick={handleSavePreset}
            disabled={!presetName.trim()}
            className="btn-secondary text-xs px-2.5 min-h-[32px]"
            title="Save current as preset"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden />
          </button>
        </div>

        {presets.length > 0 && (
          <ul className="space-y-1">
            {presets.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-1 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--surface-0)] px-2 py-1"
              >
                <button
                  type="button"
                  onClick={() => onChange({ ...values, ...p.options } as T)}
                  className="text-left flex-1 truncate text-secondary hover:text-accent cursor-pointer"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => deletePreset(toolId, p.id)}
                  aria-label={`Delete preset ${p.name}`}
                  className="text-muted hover:text-[var(--danger)] p-0.5 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
