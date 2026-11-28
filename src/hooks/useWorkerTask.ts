'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type WorkerTaskStatus = 'idle' | 'running' | 'success' | 'error' | 'cancelled' | 'timeout';

export interface WorkerProgressMessage {
  type: 'progress';
  progress: number;
  message?: string;
}

export interface WorkerResultMessage<T> {
  type: 'result';
  data: T;
}

export interface WorkerErrorMessage {
  type: 'error';
  error: string;
}

export type WorkerOutboundMessage<T> =
  | WorkerProgressMessage
  | WorkerResultMessage<T>
  | WorkerErrorMessage;

export interface UseWorkerTaskOptions<TReq> {
  createWorker: () => Worker;
  timeoutMs?: number;
  fallback?: (payload: TReq) => Promise<unknown> | unknown;
}

export function useWorkerTask<TReq, TRes>({
  createWorker,
  timeoutMs = 10000,
  fallback,
}: UseWorkerTaskOptions<TReq>) {
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rejectRef = useRef<((err: Error) => void) | null>(null);

  const [status, setStatus] = useState<WorkerTaskStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [error, setError] = useState('');
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const terminateWorker = useCallback(() => {
    cleanup();
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, [cleanup]);

  useEffect(() => terminateWorker, [terminateWorker]);

  const cancel = useCallback(() => {
    terminateWorker();
    setStatus('cancelled');
    setProgress(0);
    setProgressMessage('Cancelled');
    if (rejectRef.current) {
      rejectRef.current(new Error('Task cancelled'));
      rejectRef.current = null;
    }
  }, [terminateWorker]);

  const run = useCallback(
    async (payload: TReq): Promise<TRes | null> => {
      cleanup();
      setStatus('running');
      setProgress(0);
      setProgressMessage('');
      setError('');
      const started = performance.now();

      if (typeof Worker === 'undefined') {
        if (!fallback) {
          setStatus('error');
          setError('Web Workers are not supported in this browser.');
          return null;
        }
        try {
          const res = (await fallback(payload)) as TRes;
          setDurationMs(Math.round((performance.now() - started) * 100) / 100);
          setStatus('success');
          setProgress(100);
          return res;
        } catch (e) {
          const msg = e instanceof Error ? e.message : 'Processing failed';
          setStatus('error');
          setError(msg);
          return null;
        }
      }

      return new Promise<TRes | null>((resolve) => {
        try {
          if (!workerRef.current) {
            workerRef.current = createWorker();
          }
          const worker = workerRef.current;

          rejectRef.current = (err) => {
            setError(err.message);
            resolve(null);
          };

          timerRef.current = setTimeout(() => {
            terminateWorker();
            setStatus('timeout');
            setError(`Task timed out after ${Math.round(timeoutMs / 1000)}s. Try a smaller input.`);
            resolve(null);
          }, timeoutMs);

          worker.onmessage = (ev: MessageEvent<WorkerOutboundMessage<TRes>>) => {
            const msg = ev.data;
            if (msg.type === 'progress') {
              setProgress(msg.progress);
              if (msg.message) setProgressMessage(msg.message);
              return;
            }
            cleanup();
            rejectRef.current = null;
            setDurationMs(Math.round((performance.now() - started) * 100) / 100);
            if (msg.type === 'error') {
              const friendly = /out of memory|allocation/i.test(msg.error)
                ? 'Browser ran out of memory on this input. Try splitting into smaller chunks.'
                : msg.error;
              setStatus('error');
              setError(friendly);
              resolve(null);
            } else {
              setStatus('success');
              setProgress(100);
              resolve(msg.data);
            }
          };

          worker.onerror = (ev) => {
            terminateWorker();
            rejectRef.current = null;
            const msg = ev.message || 'Worker crashed — the input may exceed available memory.';
            setStatus('error');
            setError(msg);
            resolve(null);
          };

          worker.postMessage(payload);
        } catch (e) {
          terminateWorker();
          const msg = e instanceof Error ? e.message : 'Failed to start worker';
          setStatus('error');
          setError(msg);
          resolve(null);
        }
      });
    },
    [cleanup, createWorker, fallback, terminateWorker, timeoutMs],
  );

  return { run, cancel, status, progress, progressMessage, error, durationMs };
}
