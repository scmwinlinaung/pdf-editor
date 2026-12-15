'use client';

// ExportMenu — export the flattened PDF, download audio, or produce a
// backup ZIP (also the iCloud/manual sync bundle).

import { useState } from 'react';
import { ChevronDown, Download, FileArchive, FileText } from 'lucide-react';

export interface ExportMenuProps {
  onExportPdf(): Promise<void>;
  onBackupZip(): Promise<void>;
  onDownloadAudio(): Promise<void>;
}

export function ExportMenu({ onExportPdf, onBackupZip, onDownloadAudio }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setOpen(false);
    void fn().finally(() => setBusy(false));
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Export"
        aria-expanded={open}
        disabled={busy}
        className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Export
        <ChevronDown className="h-3 w-3" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 w-48 rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl">
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
            onClick={() => run(onExportPdf)}
          >
            <FileText className="h-4 w-4" aria-hidden="true" /> Export PDF
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
            onClick={() => run(onDownloadAudio)}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download audio
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
            onClick={() => run(onBackupZip)}
          >
            <FileArchive className="h-4 w-4" aria-hidden="true" /> Backup ZIP
          </button>
        </div>
      )}
    </div>
  );
}
