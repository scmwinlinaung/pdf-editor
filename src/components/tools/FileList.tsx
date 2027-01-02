'use client';

import { useState } from 'react';
import { FileText, GripVertical, X } from 'lucide-react';
import { formatBytes, fileExtension } from '@/lib/files';
import { useLocale } from '@/i18n/LocaleProvider';

interface FileListProps {
  files: File[];
  reorderable: boolean;
  onRemove: (index: number) => void;
  onReorder: (from: number, to: number) => void;
}

export function FileList({ files, reorderable, onRemove, onReorder }: FileListProps) {
  const { t, fmt } = useLocale();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  return (
    <ul className="space-y-2" aria-label={t.fileList.selectedAria}>
      {files.map((f, i) => (
        <li
          key={`${f.name}-${i}`}
          draggable={reorderable}
          onDragStart={(e) => {
            setDragIndex(i);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragOver={(e) => {
            if (dragIndex === null) return;
            e.preventDefault();
            setOverIndex(i);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragIndex !== null && dragIndex !== i) onReorder(dragIndex, i);
            setDragIndex(null);
            setOverIndex(null);
          }}
          onDragEnd={() => {
            setDragIndex(null);
            setOverIndex(null);
          }}
          className={`flex items-center gap-3 rounded-xl border bg-white px-3 py-2.5 ${
            overIndex === i && dragIndex !== null && dragIndex !== i
              ? 'border-brand-400 bg-brand-50'
              : 'border-slate-200'
          } ${dragIndex === i ? 'opacity-50' : ''}`}
        >
          {reorderable && (
            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-300" aria-hidden="true" />
          )}
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-slate-800">{f.name}</span>
            <span className="text-xs text-slate-400">
              {formatBytes(f.size).replace(' ', ' ')}
              {reorderable && i === 0 ? ` · ${t.fileList.willBeFirst}` : ''}
            </span>
          </span>
          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-400">
            {fileExtension(f.name).replace('.', '') || '?'}
          </span>
          <button
            type="button"
            onClick={() => onRemove(i)}
            aria-label={fmt(t.fileList.removeFile, { name: f.name })}
            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
