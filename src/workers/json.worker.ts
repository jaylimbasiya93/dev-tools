import { processJson, type JsonToolOptions } from '@/features/tools/data/jsonEngine';

export interface JsonWorkerRequest {
  input: string;
  options: JsonToolOptions;
}

self.onmessage = (ev: MessageEvent<JsonWorkerRequest>) => {
  try {
    self.postMessage({ type: 'progress', progress: 35, message: 'Parsing JSON…' });
    const result = processJson(ev.data.input, ev.data.options);
    self.postMessage({ type: 'result', data: result });
  } catch (e) {
    self.postMessage({
      type: 'error',
      error: e instanceof Error ? e.message : 'Failed to process JSON',
    });
  }
};
