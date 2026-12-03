'use client';

import { useEffect, useRef } from 'react';

interface SidebarAdSlotProps {
  id: string;
  src: string;
}

/**
 * Mounts an external HilltopAds zone script inside an isolated sidebar slot container.
 */
export function SidebarAdSlot({ id, src }: SidebarAdSlotProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    host.innerHTML = '';

    const script = document.createElement('script') as HTMLScriptElement & {
      settings?: Record<string, unknown>;
    };
    script.settings = {};
    script.src = src;
    script.async = true;
    script.referrerPolicy = 'no-referrer-when-downgrade';

    host.appendChild(script);

    return () => {
      host.innerHTML = '';
    };
  }, [src]);

  return (
    <div
      data-ad-slot={id}
      className="mx-3 my-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--surface-1)]/60 p-1.5 overflow-hidden"
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="font-mono text-[9px] uppercase tracking-wider text-muted">Sponsored</span>
      </div>
      <div ref={hostRef} className="min-h-[120px] w-full flex items-center justify-center overflow-hidden" />
    </div>
  );
}
