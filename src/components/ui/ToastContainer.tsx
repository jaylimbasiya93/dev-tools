'use client';

import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '@/stores/toastStore';

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex items-center gap-2.5 rounded-md border border-[var(--border-default)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs text-foreground shadow-lg"
        >
          {t.kind === 'success' && <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" aria-hidden />}
          {t.kind === 'error' && <AlertCircle className="w-4 h-4 text-[var(--danger)] shrink-0" aria-hidden />}
          {t.kind === 'info' && <Info className="w-4 h-4 text-[var(--info)] shrink-0" aria-hidden />}
          <span className="flex-1 font-medium">{t.message}</span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="text-muted hover:text-foreground p-0.5 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
