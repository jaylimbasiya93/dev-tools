import { runRegexEngine } from '@/features/tools/web/regexEngine';

self.onmessage = (
  ev: MessageEvent<{
    pattern: string;
    flags: string;
    text: string;
    replaceWith?: string;
    mode?: 'match' | 'replace' | 'split' | 'multiline';
  }>,
) => {
  try {
    const res = runRegexEngine(ev.data);
    self.postMessage({ type: 'result', data: res });
  } catch (e) {
    self.postMessage({
      type: 'error',
      error: e instanceof Error ? e.message : 'Regex worker error',
    });
  }
};
