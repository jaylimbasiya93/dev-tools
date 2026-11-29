'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePreference = 'dark' | 'light' | 'system';
export type AccentPreset = 'mint' | 'cyan' | 'indigo' | 'amber' | 'rose';
export type EditorFont = 'jetbrains' | 'system';
export type IndentOption = '2' | '4' | 'tab';

export interface UserSettings {
  theme: ThemePreference;
  accent: AccentPreset;
  editorFont: EditorFont;
  editorFontSize: number;
  ligatures: boolean;
  lineWrap: boolean;
  indentDefault: IndentOption;
  vimMode: boolean;
  historyEnabled: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
}

interface SettingsState extends UserSettings {
  resolvedTheme: 'dark' | 'light';
  setSetting: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void;
  toggleTheme: () => void;
  resetSettings: () => void;
  importSettings: (json: Partial<UserSettings>) => void;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  accent: 'mint',
  editorFont: 'jetbrains',
  editorFontSize: 13,
  ligatures: false,
  lineWrap: true,
  indentDefault: '2',
  vimMode: false,
  historyEnabled: true,
  reduceMotion: false,
  highContrast: false,
};

function resolveTheme(theme: ThemePreference): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  if (theme === 'system') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return theme;
}

export function applyDomSettings(settings: UserSettings): 'dark' | 'light' {
  const resolved = resolveTheme(settings.theme);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('light', resolved === 'light');
    root.classList.toggle('reduce-motion', settings.reduceMotion);
    root.classList.toggle('high-contrast', settings.highContrast);
    root.dataset.accent = settings.accent;
    root.style.colorScheme = resolved;
  }
  return resolved;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_SETTINGS,
      resolvedTheme: 'dark',
      setSetting: (key, value) => {
        const next = { ...get(), [key]: value };
        const resolvedTheme = applyDomSettings(next);
        set({ [key]: value, resolvedTheme } as Partial<SettingsState>);
      },
      toggleTheme: () => {
        const current = get().resolvedTheme;
        const nextTheme: ThemePreference = current === 'dark' ? 'light' : 'dark';
        const next = { ...get(), theme: nextTheme };
        const resolvedTheme = applyDomSettings(next);
        set({ theme: nextTheme, resolvedTheme });
      },
      resetSettings: () => {
        const resolvedTheme = applyDomSettings(DEFAULT_SETTINGS);
        set({ ...DEFAULT_SETTINGS, resolvedTheme });
      },
      importSettings: (partial) => {
        const merged: UserSettings = { ...DEFAULT_SETTINGS, ...partial };
        const resolvedTheme = applyDomSettings(merged);
        set({ ...merged, resolvedTheme });
      },
    }),
    {
      name: 'nexatools-settings',
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.resolvedTheme = applyDomSettings(state);
        }
      },
    },
  ),
);
