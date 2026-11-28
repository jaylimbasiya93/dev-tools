'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Upload, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileDropProps {
  onTextLoaded?: (text: string, filename: string) => void;
  onFilesLoaded?: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  directory?: boolean;
  maxWarnBytes?: number;
  children?: ReactNode;
  className?: string;
}

export function FileDrop({
  onTextLoaded,
  onFilesLoaded,
  accept,
  multiple = false,
  directory = false,
  maxWarnBytes = 5 * 1024 * 1024,
  children,
  className,
}: FileDropProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sizeWarning, setSizeWarning] = useState('');

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    if (totalSize > maxWarnBytes) {
      setSizeWarning(
        `Large file (${(totalSize / (1024 * 1024)).toFixed(1)} MB) — processing runs in a background worker.`,
      );
    } else {
      setSizeWarning('');
    }

    if (onFilesLoaded) {
      onFilesLoaded(files);
      return;
    }

    if (onTextLoaded && files[0]) {
      const text = await files[0].text();
      onTextLoaded(text, files[0].name);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
      className={cn('relative', className)}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        // @ts-expect-error webkitdirectory is supported in Chromium/Firefox/Safari
        webkitdirectory={directory ? '' : undefined}
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {children ?? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] hover:border-[var(--accent)] bg-[var(--surface-0)]/60 p-6 text-center transition-colors cursor-pointer"
        >
          <Upload className="w-5 h-5 mx-auto text-muted mb-2" aria-hidden />
          <p className="text-xs font-medium text-foreground">
            Drop {multiple ? 'files' : 'a file'} here or click to browse
          </p>
          <p className="text-[11px] text-muted mt-1">Processed locally in your browser</p>
        </button>
      )}

      {dragging && (
        <div
          aria-hidden
          className="absolute inset-0 z-20 rounded-[var(--radius-md)] border-2 border-dashed border-[var(--accent)] bg-[var(--surface-0)]/90 flex items-center justify-center pointer-events-none"
        >
          <span className="text-xs font-semibold text-accent">Drop file to load</span>
        </div>
      )}

      {sizeWarning && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--warning)]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden />
          <span>{sizeWarning}</span>
        </p>
      )}
    </div>
  );
}

export function FilePickerButton({
  onTextLoaded,
  onFilesLoaded,
  accept,
  multiple,
  label = 'Open file',
}: {
  onTextLoaded?: (text: string, filename: string) => void;
  onFilesLoaded?: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={async (e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length === 0) return;
          if (onFilesLoaded) onFilesLoaded(files);
          else if (onTextLoaded && files[0]) onTextLoaded(await files[0].text(), files[0].name);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="btn-ghost text-xs min-h-[32px]"
      >
        <Upload className="w-3.5 h-3.5" aria-hidden />
        <span>{label}</span>
      </button>
    </>
  );
}
