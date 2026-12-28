'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { ToolConfig } from '@/lib/tools';
import { takePendingFiles } from '@/lib/pendingFiles';
import { useFileTool, type ToolRun } from '@/hooks/useFileTool';
import { UploadDropzone } from './UploadDropzone';
import { FileList } from './FileList';
import { ProgressBar } from './ProgressBar';
import { ResultPanel } from './ResultPanel';
import { ErrorAlert } from './ErrorAlert';
import { Button } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';

interface ToolWorkflowProps {
  config: ToolConfig;
  /** Tool-specific option controls, rendered in the ready phase. A function
   * form receives the staged files (e.g. for live page previews). */
  optionsForm?: ReactNode | ((state: { files: File[] }) => ReactNode);
  /** The tool's processing function. */
  run: ToolRun;
  /** Current option values (controlled by the page). */
  options: Record<string, unknown>;
  /** Action button label, e.g. "Merge PDF". */
  actionLabel?: string;
  /** Zip name for "download all" (multi-output tools). */
  zipName?: string;
  /** Hide the action button — page renders its own workspace controls. */
  hideAction?: boolean;
  /** Disable the action button (e.g. form not yet valid). */
  actionDisabled?: boolean;
  /** Optional note shown under the action button in the ready phase. */
  readyNote?: ReactNode;
  /** Show a pdf.js preview of the first PDF output in the done panel
   * (decrypt restores a file the user otherwise can't see). */
  previewPdf?: boolean;
  /**
   * Escape hatch for tools with a custom ready-phase UI (organize, sign, edit).
   * When provided it replaces the file list + options form in the ready phase.
   */
  workspace?: (state: {
    files: File[];
    process: () => void;
    removeFile: (i: number) => void;
    reset: () => void;
  }) => ReactNode;
  /** Files staged at mount (a restored editor session) — skips the dropzone. */
  initialFiles?: File[];
}

export function ToolWorkflow({
  config,
  optionsForm,
  run,
  options,
  actionLabel,
  zipName = 'files.zip',
  hideAction = false,
  actionDisabled = false,
  readyNote,
  previewPdf = false,
  workspace,
  initialFiles,
}: ToolWorkflowProps) {
  const tool = useFileTool(config, run, options, initialFiles);
  const { t } = useLocale();
  const tookPending = useRef(false);

  // Handoff: a file dropped on the homepage lands here.
  useEffect(() => {
    if (tookPending.current) return;
    tookPending.current = true;
    const pending = takePendingFiles();
    if (pending?.length) tool.addFiles(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const multiple = config.maxFiles > 1;
  const canProcess = tool.files.length >= config.minFiles;
  const zip = useMemo(
    () => zipName.replace(/\.pdf$/i, '') + '.zip',
    [zipName],
  );

  return (
    <div>
      {tool.phase === 'idle' && (
        <UploadDropzone
          accept={config.accept}
          extensions={config.extensions}
          multiple={multiple}
          maxFileMb={config.maxFileMb}
          onFiles={tool.addFiles}
        />
      )}

      {tool.phase === 'ready' &&
        (workspace ? (
          workspace({
            files: tool.files,
            process: () => void tool.process(),
            removeFile: tool.removeFile,
            reset: tool.reset,
          })
        ) : (
          <div className="space-y-4">
            {tool.error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800" role="alert">
                {tool.error}
              </div>
            )}
            <FileList
              files={tool.files}
              reorderable={config.reorderable}
              onRemove={tool.removeFile}
              onReorder={tool.reorderFiles}
            />
            {optionsForm && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                {typeof optionsForm === 'function' ? optionsForm({ files: tool.files }) : optionsForm}
              </div>
            )}
            {readyNote}
            {!hideAction && (
              <Button
                size="lg"
                onClick={() => void tool.process()}
                disabled={!canProcess || actionDisabled}
                className="w-full sm:w-auto"
              >
                {actionLabel ?? t.common.process}
              </Button>
            )}
          </div>
        ))}

      {tool.phase === 'processing' && tool.progress && (
        <ProgressBar progress={tool.progress} onCancel={tool.cancel} />
      )}

      {tool.phase === 'processing' && !tool.progress && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500" role="status">
          {t.common.workingOnFile}
        </div>
      )}

      {tool.phase === 'done' && (
        <ResultPanel outputs={tool.outputs} zipName={zip} onReset={tool.reset} previewPdf={previewPdf} />
      )}

      {tool.phase === 'error' && tool.error && (
        <ErrorAlert error={tool.error} suggestSlug={tool.errorSlug} onRetry={tool.reset} />
      )}
    </div>
  );
}
