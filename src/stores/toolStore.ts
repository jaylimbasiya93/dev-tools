'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ToolPreset {
  id: string;
  name: string;
  options: Record<string, unknown>;
}

export interface ToolDocumentTab {
  id: string;
  title: string;
  input: string;
  secondaryInput?: string;
}

interface ToolState {
  favorites: string[];
  recent: string[];
  usage: Record<string, { count: number; lastUsed: number }>;
  presets: Record<string, ToolPreset[]>;
  tabs: Record<string, ToolDocumentTab[]>;
  activeTab: Record<string, string>;
  sensitiveHistoryOptIn: Record<string, boolean>;
  toggleFavorite: (slug: string) => void;
  recordUsage: (slug: string) => void;
  savePreset: (toolId: string, name: string, options: Record<string, unknown>) => void;
  renamePreset: (toolId: string, presetId: string, name: string) => void;
  deletePreset: (toolId: string, presetId: string) => void;
  setTabs: (toolId: string, tabs: ToolDocumentTab[], activeId?: string) => void;
  setActiveTab: (toolId: string, tabId: string) => void;
  setSensitiveHistoryOptIn: (toolId: string, enabled: boolean) => void;
  clearAllToolData: () => void;
}

const MAX_RECENT = 18;

export const useToolStore = create<ToolState>()(
  persist(
    (set) => ({
      favorites: [],
      recent: [],
      usage: {},
      presets: {},
      tabs: {},
      activeTab: {},
      sensitiveHistoryOptIn: {},
      toggleFavorite: (slug) =>
        set((s) => ({
          favorites: s.favorites.includes(slug)
            ? s.favorites.filter((f) => f !== slug)
            : [...s.favorites, slug],
        })),
      recordUsage: (slug) =>
        set((s) => {
          const recent = [slug, ...s.recent.filter((r) => r !== slug)].slice(0, MAX_RECENT);
          const prev = s.usage[slug];
          return {
            recent,
            usage: {
              ...s.usage,
              [slug]: { count: (prev?.count ?? 0) + 1, lastUsed: Date.now() },
            },
          };
        }),
      savePreset: (toolId, name, options) =>
        set((s) => {
          const list = s.presets[toolId] ?? [];
          const preset: ToolPreset = {
            id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name,
            options,
          };
          return { presets: { ...s.presets, [toolId]: [...list, preset] } };
        }),
      renamePreset: (toolId, presetId, name) =>
        set((s) => ({
          presets: {
            ...s.presets,
            [toolId]: (s.presets[toolId] ?? []).map((p) => (p.id === presetId ? { ...p, name } : p)),
          },
        })),
      deletePreset: (toolId, presetId) =>
        set((s) => ({
          presets: {
            ...s.presets,
            [toolId]: (s.presets[toolId] ?? []).filter((p) => p.id !== presetId),
          },
        })),
      setTabs: (toolId, tabs, activeId) =>
        set((s) => ({
          tabs: { ...s.tabs, [toolId]: tabs },
          ...(activeId ? { activeTab: { ...s.activeTab, [toolId]: activeId } } : {}),
        })),
      setActiveTab: (toolId, tabId) =>
        set((s) => ({
          activeTab: { ...s.activeTab, [toolId]: tabId },
        })),
      setSensitiveHistoryOptIn: (toolId, enabled) =>
        set((s) => ({
          sensitiveHistoryOptIn: { ...s.sensitiveHistoryOptIn, [toolId]: enabled },
        })),
      clearAllToolData: () =>
        set({
          favorites: [],
          recent: [],
          usage: {},
          presets: {},
          tabs: {},
          activeTab: {},
          sensitiveHistoryOptIn: {},
        }),
    }),
    { name: 'nexatools-tools-v1' },
  ),
);
