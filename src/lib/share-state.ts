import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

export interface SharedToolState {
  options?: Record<string, unknown>;
  input?: string;
  mode?: string;
}

export function encodeSharedState(state: SharedToolState, includeInput = false): string {
  const payload: SharedToolState = {
    options: state.options,
    mode: state.mode,
    ...(includeInput && state.input !== undefined ? { input: state.input } : {}),
  };
  return `#s=${compressToEncodedURIComponent(JSON.stringify(payload))}`;
}

export function decodeSharedState(hash: string): SharedToolState | null {
  try {
    if (!hash || !hash.includes('s=')) return null;
    const raw = hash.replace(/^#/, '');
    const params = new URLSearchParams(raw);
    const compressed = params.get('s');
    if (!compressed) return null;
    const json = decompressFromEncodedURIComponent(compressed);
    if (!json) return null;
    return JSON.parse(json) as SharedToolState;
  } catch {
    return null;
  }
}

const HANDOFF_KEY = 'nexatools:handoff';

export function setToolHandoff(targetSlug: string, content: string): void {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ targetSlug, content, ts: Date.now() }));
  } catch {
    /* ignore quota errors */
  }
}

export function consumeToolHandoff(slug: string): string | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { targetSlug?: string; content?: string; ts?: number };
    if (parsed.targetSlug === slug && typeof parsed.content === 'string') {
      sessionStorage.removeItem(HANDOFF_KEY);
      return parsed.content;
    }
    return null;
  } catch {
    return null;
  }
}
