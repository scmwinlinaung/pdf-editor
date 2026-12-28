'use client';

import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { formatBytes } from '@/lib/files';
import { useLocale } from '@/i18n/LocaleProvider';

interface UploadDropzoneProps {
  accept: string;
  extensions: string[];
  multiple: boolean;
  maxFileMb: number;
  onFiles: (files: FileList | File[]) => void;
  compact?: boolean;
}

export function UploadDropzone({ accept, extensions, multiple, maxFileMb, onFiles, compact = false }: UploadDropzoneProps) {
  const { t, fmt } = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = e.dataTransfer.files;
    if (files?.length) onFiles(multiple ? files : [files[0]]);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={t.dropzone.aria}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={drop}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed text-center transition-colors ${
        compact ? 'gap-2 px-6 py-8' : 'gap-3 px-8 py-14'
      } ${dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 bg-white hover:border-brand-400 hover:bg-brand-50/40'}`}
    >
      <span
        className={`flex items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/25 ${
          compact ? 'h-10 w-10' : 'h-14 w-14'
        }`}
      >
        <UploadCloud className={compact ? 'h-5 w-5' : 'h-7 w-7'} aria-hidden="true" />
      </span>
      <p className={`font-bold text-slate-900 ${compact ? 'text-sm' : 'text-base'}`}>
        {multiple ? t.dropzone.titleMultiple : t.dropzone.titleSingle}
      </p>
      <p className="text-xs text-slate-500">
        {fmt(multiple ? t.dropzone.metaMultiple : t.dropzone.meta, {
          exts: extensions.join(', '),
          size: formatBytes(maxFileMb * 1024 * 1024),
        })}
      </p>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) onFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
