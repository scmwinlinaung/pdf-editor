'use client';

import { useEffect, useRef, useState } from 'react';
import { getTool } from '@/lib/tools';
import { annotatePdf, type EditorItem } from '@/lib/tools/annotate';
import { pdfToDocx } from '@/lib/tools/pdfToDocx';
import { pdfToXlsx } from '@/lib/tools/pdfToXlsx';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PdfEditor } from '@/components/editor/PdfEditor';
import { Button } from '@/components/ui';
import { printBlob, saveBlob } from '@/lib/download';
import { trackExportFormat } from '@/lib/analytics/track';
import { clearSession, loadSession, saveSession } from '@/lib/sessionStore';
import { useLocale } from '@/i18n/LocaleProvider';
import { SHARED_TOOL_UI } from '@/i18n/toolUi/shared';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

const tool = getTool('edit-pdf')!;
const MAX_SESSION_MB = 80;

export function EditClient() {
  const { locale, fmt } = useLocale();
  const shared = SHARED_TOOL_UI[locale];
  const ui = EDITOR_TOOLS_UI[locale];
  const [items, setItems] = useState<EditorItem[]>([]);
  // refreshed drafts: remount ToolWorkflow with initialFiles on Resume
  const [workflowKey, setWorkflowKey] = useState(0);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const stagedFileRef = useRef<File | null>(null);
  const [restore, setRestore] = useState<{ file: File; items: EditorItem[]; savedAt: number } | null>(null);
  const [exporting, setExporting] = useState(false);

  /** Flatten the CURRENT edits onto the staged PDF and download it as PDF,
   * Word, or Excel — no handoff, no "download first" detour. Word/Excel
   * convert the flattened copy so edits (text boxes, white-out, stamps…)
   * are reflected in the extracted text. */
  async function handleExport(kind: 'pdf' | 'word' | 'excel') {
    if (!stagedFile || exporting) return;
    setExporting(true);
    try {
      const flat = await annotatePdf({
        files: [stagedFile],
        options: { items, outputSuffix: 'edited' },
        report: () => {},
        signal: new AbortController().signal,
      });
      trackExportFormat({ format: kind, mode: 'edit' });
      if (kind === 'pdf') {
        saveBlob(flat[0].blob, flat[0].name);
        return;
      }
      const flatFile = new File([flat[0].blob], flat[0].name, { type: 'application/pdf' });
      const outs =
        kind === 'word'
          ? await pdfToDocx({
              files: [flatFile],
              options: { pageBreaks: true },
              report: () => {},
              signal: new AbortController().signal,
            })
          : await pdfToXlsx({
              files: [flatFile],
              options: { layout: 'single-sheet' },
              report: () => {},
              signal: new AbortController().signal,
            });
      saveBlob(outs[0].blob, outs[0].name);
    } catch (err) {
      window.alert(
        err instanceof Error
          ? `${ui.exportFailedPrefix} ${err.message}`
          : ui.exportFailedFallback,
      );
    } finally {
      setExporting(false);
    }
  }

  /** Flatten the current edits onto the staged PDF and open the browser print dialog. */
  async function handlePrint() {
    if (!stagedFile || exporting) return;
    setExporting(true);
    try {
      const flat = await annotatePdf({
        files: [stagedFile],
        options: { items, outputSuffix: 'edited' },
        report: () => {},
        signal: new AbortController().signal,
      });
      trackExportFormat({ format: 'print', mode: 'edit' });
      await printBlob(flat[0].blob);
    } catch (err) {
      window.alert(
        err instanceof Error
          ? `${ui.printFailedPrefix} ${err.message}`
          : ui.printFailedFallback,
      );
    } finally {
      setExporting(false);
    }
  }

  // look for a draft session once on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await loadSession(tool.slug);
      if (!cancelled && saved) {
        setRestore({
          file: new File([saved.bytes], saved.fileName, { type: 'application/pdf' }),
          items: saved.items,
          savedAt: saved.savedAt,
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // persist the draft (file + edits) so a refresh never loses work
  useEffect(() => {
    if (!stagedFile) return;
    const timer = setTimeout(async () => {
      if (stagedFile.size <= MAX_SESSION_MB * 1024 * 1024) {
        await saveSession(tool.slug, stagedFile.name, await stagedFile.arrayBuffer(), items);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [stagedFile, items]);

  function resumeSession() {
    if (!restore) return;
    setItems(restore.items);
    setStagedFile(restore.file);
    setWorkflowKey((k) => k + 1); // remount ToolWorkflow with initialFiles
  }

  function discardSession() {
    void clearSession(tool.slug);
    setRestore(null);
  }

  const minAgo = restore ? Math.max(1, Math.round((Date.now() - restore.savedAt) / 60000)) : 0;

  return (
    <>
      {restore && !stagedFile && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            {shared.unsavedSessionPrefix} <strong>{restore.file.name}</strong> ({fmt(shared.savedMinAgo, { min: minAgo })}).
          </p>
          <div className="flex gap-2">
            <Button size="md" onClick={resumeSession}>
              {shared.resumeSession}
            </Button>
            <Button size="md" variant="secondary" onClick={discardSession}>
              {shared.discard}
            </Button>
          </div>
        </div>
      )}
      <ToolWorkflow
        key={workflowKey}
        config={tool}
        run={async (ctx) => {
          const out = await annotatePdf(ctx);
          // the downloaded PDF makes the draft stale
          void clearSession(tool.slug);
          return out;
        }}
        options={{ items, outputSuffix: 'edited' }}
        initialFiles={restore && stagedFile === restore.file ? [restore.file] : undefined}
        actionLabel={ui.editAction}
        hideAction
        workspace={({ files, process, reset }) => {
          const f = files[0] ?? null;
          if (stagedFileRef.current !== f) {
            stagedFileRef.current = f;
            queueMicrotask(() => setStagedFile(stagedFileRef.current));
          }
          return (
            <div className="fixed inset-0 z-50 flex flex-col bg-slate-800">
              <div className="flex items-center justify-between gap-4 bg-slate-900 px-4 py-2">
                <span className="truncate text-sm text-slate-300">{files[0].name}</span>
                <button
                  type="button"
                  onClick={reset}
                  className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
                >
                  {shared.exit}
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <PdfEditor
                  file={files[0]}
                  mode="edit"
                  items={items}
                  onChange={setItems}
                  onDone={process}
                  doneDisabled={items.length === 0}
                  doneLabel={shared.done}
                  onExport={handleExport}
                  onPrint={handlePrint}
                  exportBusy={exporting}
                />
              </div>
            </div>
          );
        }}
      />
    </>
  );
}
