'use client';

import { useCallback, useEffect, useState } from 'react';
import { decodeSharedState, consumeToolHandoff } from '@/lib/share-state';
import {
  addHistoryEntry,
  clearToolHistory,
  deleteHistoryEntry,
  getToolHistory,
  type HistoryEntry,
} from '@/lib/storage/historyDb';
import { useSettingsStore } from '@/stores/settingsStore';
import { useToolStore } from '@/stores/toolStore';

export function usePersistentOptions<T extends Record<string, unknown>>(
  toolId: string,
  defaults: T,
) {
  const storageKey = `nexatools:opts:${toolId}`;
  const [options, setOptionsState] = useState<T>(() => {
    if (typeof window === 'undefined') return defaults;
    try {
      const shared = decodeSharedState(window.location.hash);
      const saved = localStorage.getItem(storageKey);
      const parsedSaved = saved ? (JSON.parse(saved) as Partial<T>) : {};
      return {
        ...defaults,
        ...parsedSaved,
        ...(shared?.options ? (shared.options as Partial<T>) : {}),
      };
    } catch {
      return defaults;
    }
  });

  const setOptions = useCallback(
    (updater: T | ((prev: T) => T)) => {
      setOptionsState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    },
    [storageKey],
  );

  const resetOptions = useCallback(() => {
    setOptions(defaults);
  }, [defaults, setOptions]);

  return { options, setOptions, resetOptions };
}

export function useInitialToolInput(slug: string, fallbackInput: string): {
  initialInput: string;
  initialMode?: string;
} {
  const [state] = useState(() => {
    if (typeof window === 'undefined') return { initialInput: fallbackInput };
    const handoff = consumeToolHandoff(slug);
    if (handoff !== null) return { initialInput: handoff };
    const shared = decodeSharedState(window.location.hash);
    if (shared?.input !== undefined) {
      return { initialInput: shared.input, initialMode: shared.mode };
    }
    return { initialInput: fallbackInput, initialMode: shared?.mode };
  });
  return state;
}

export function useToolHistory(toolId: string, sensitive = false) {
  const globalHistoryEnabled = useSettingsStore((s) => s.historyEnabled);
  const sensitiveOptIn = useToolStore((s) => Boolean(s.sensitiveHistoryOptIn[toolId]));
  const setSensitiveOptIn = useToolStore((s) => s.setSensitiveHistoryOptIn);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const enabled = globalHistoryEnabled && (!sensitive || sensitiveOptIn);

  const refresh = useCallback(async () => {
    if (!enabled) {
      return;
    }
    const items = await getToolHistory(toolId);
    setEntries(items);
  }, [enabled, toolId]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void getToolHistory(toolId).then((items) => {
      if (!cancelled) {
        setEntries(items);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, toolId]);

  const recordRun = useCallback(
    async (input: string, outputPreview: string, options?: Record<string, unknown>, label?: string) => {
      if (!enabled || !input.trim()) return;
      await addHistoryEntry({
        toolId,
        input,
        inputPreview: input.slice(0, 140),
        outputPreview: outputPreview.slice(0, 140),
        options,
        label,
      });
      await refresh();
    },
    [enabled, refresh, toolId],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteHistoryEntry(id);
      await refresh();
    },
    [refresh],
  );

  const clear = useCallback(async () => {
    await clearToolHistory(toolId);
    await refresh();
  }, [refresh, toolId]);

  return {
    entries: enabled ? entries : [],
    loading,
    enabled,
    sensitive,
    sensitiveOptIn,
    setSensitiveOptIn: (val: boolean) => setSensitiveOptIn(toolId, val),
    recordRun,
    remove,
    clear,
    refresh,
  };
}
