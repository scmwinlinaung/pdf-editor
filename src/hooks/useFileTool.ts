'use client';

import { useCallback, useRef, useState } from 'react';
import type { OutputFile, Progress, ToolContext } from '@/lib/tools/types';
import type { ToolConfig } from '@/lib/tools';
import { fileExtension, validateFiles } from '@/lib/files';
import { PdfEncryptedError, PdfPasswordError } from '@/lib/pdf/pdfLib';
import { ToolSuggestError } from '@/lib/tools/errors';
import { trackToolRun } from '@/lib/analytics/track';

export type ToolPhase = 'idle' | 'ready' | 'processing' | 'done' | 'error';

export interface FileToolState {
  phase: ToolPhase;
  files: File[];
  outputs: OutputFile[];
  error: string | null;
  errorSlug: string | null; // e.g. 'unlock-pdf' — suggest this tool
  progress: Progress | null;
  addFiles: (files: FileList | File[]) => void;
  removeFile: (index: number) => void;
  reorderFiles: (from: number, to: number) => void;
  process: () => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

export type ToolRun = (ctx: ToolContext) => Promise<OutputFile[]>;

/**
 * The shared state machine behind every tool page:
 * idle → ready (files staged) → processing → done | error.
 */
export function useFileTool(
  config: Pick<ToolConfig, 'slug' | 'accept' | 'extensions' | 'minFiles' | 'maxFiles' | 'maxFileMb' | 'reorderable'>,
  run: ToolRun,
  options: Record<string, unknown>,
  /** Files staged at mount (e.g. a restored editor session) — skips the dropzone. */
  initialFiles?: File[],
): FileToolState {
  const [phase, setPhase] = useState<ToolPhase>(initialFiles?.length ? 'ready' : 'idle');
  const [files, setFiles] = useState<File[]>(initialFiles ?? []);
  const [outputs, setOutputs] = useState<OutputFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [errorSlug, setErrorSlug] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // keep latest options without making process() stale
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const addFiles = useCallback(
    (list: FileList | File[]) => {
      const incoming = Array.from(list);
      setError(null);
      setErrorSlug(null);
      const { accepted, errors } = validateFiles(incoming, config);
      const room = config.maxFiles - files.length;
      const limited = accepted.slice(0, Math.max(room, 0));
      if (accepted.length > room) {
        errors.push(`You can process up to ${config.maxFiles} files here`);
      }
      if (errors.length > 0) {
        setError(errors.join(' · '));
      }
      if (limited.length > 0) {
        const next = [...files, ...limited];
        setFiles(next);
        setPhase('ready');
      } else if (files.length === 0) {
        setPhase('idle');
      }
    },
    [config, files],
  );

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) setPhase('idle');
      return next;
    });
  }, []);

  const reorderFiles = useCallback((from: number, to: number) => {
    setFiles((prev) => {
      if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const process = useCallback(async () => {
    if (files.length < config.minFiles) {
      setError(`Select at least ${config.minFiles} file${config.minFiles > 1 ? 's' : ''} first`);
      setPhase('error');
      return;
    }
    setError(null);
    setErrorSlug(null);
    setProgress({ percent: 0 });
    setPhase('processing');
    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = performance.now();
    const inputBytes = files.reduce((total, f) => total + f.size, 0);
    try {
      const out = await run({
        files,
        options: optionsRef.current,
        report: (p) => setProgress(p),
        signal: controller.signal,
      });
      setOutputs(out);
      setProgress(null);
      setPhase('done');
      trackToolRun({
        tool: config.slug,
        status: 'success',
        inputBytes,
        outputBytes: out.reduce((total, f) => total + f.blob.size, 0),
        durationMs: performance.now() - startedAt,
      });
    } catch (err) {
      setProgress(null);
      if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        trackToolRun({ tool: config.slug, status: 'cancel', inputBytes, durationMs: performance.now() - startedAt });
        setPhase(files.length > 0 ? 'ready' : 'idle');
        return;
      }
      let errorSlug: string | undefined;
      if (err instanceof PdfPasswordError || (err as { name?: string })?.name === 'PqcUnlockError') {
        // retriable in place: keep the file staged so the user can just retype
        // (duck-typed by name — the PQC error class lives behind the /crypto
        // subpath and must not be imported into this shared hook)
        setError(err instanceof Error ? err.message : 'Wrong password');
        setPhase('ready');
        return;
      }
      if (err instanceof ToolSuggestError) {
        setError(err.message);
        setErrorSlug(err.suggestSlug);
        errorSlug = err.suggestSlug;
      } else if (err instanceof PdfEncryptedError) {
        setError('This PDF is password-protected. Remove the password first — it only takes a second.');
        setErrorSlug('unlock-pdf');
        errorSlug = 'unlock-pdf';
      } else {
        setError(err instanceof Error ? err.message : 'Something went wrong while processing your file.');
      }
      trackToolRun({
        tool: config.slug,
        status: 'error',
        inputBytes,
        durationMs: performance.now() - startedAt,
        errorSlug,
      });
      setPhase('error');
    } finally {
      abortRef.current = null;
    }
  }, [config, files, run]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setFiles([]);
    setOutputs([]);
    setError(null);
    setErrorSlug(null);
    setProgress(null);
    setPhase('idle');
  }, []);

  return {
    phase,
    files,
    outputs,
    error,
    errorSlug,
    progress,
    addFiles,
    removeFile,
    reorderFiles,
    process,
    cancel,
    reset,
  };
}

export function extensionAccepted(file: File, extensions: string[]): boolean {
  return extensions.includes(fileExtension(file.name));
}
