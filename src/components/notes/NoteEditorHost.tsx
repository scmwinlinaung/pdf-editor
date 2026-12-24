'use client';

// Composition root for /notes: owns the document (useNoteDoc), audio
// recording + playback, OCR search, PDF underlay loading, and export/backup
// wiring — then renders the package's <NoteEditor> through its slots.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileSearch, Sparkles } from 'lucide-react';
import { newId, type NoteStroke } from '@winlinaung/ink-engine/core';
import { defaultNoteStore, getAsset } from '@winlinaung/ink-engine/web';
import { NoteEditor, useNoteDoc } from '@winlinaung/ink-engine/react';
import { preparePdfPages } from '@/lib/notes/importPdf';
import { exportNotebookToPdf } from '@winlinaung/ink-engine/pdf';
import { buildBackupZip, collectNotebookAssets } from '@/lib/notes/backup';
import { mimeToExt } from '@/lib/notes/audioTimeline';
import { syncNotebookToDrive } from '@/lib/notes/sync/syncService';
import { driveIsConnected } from '@/lib/notes/sync/googleDrive';
import { announceAutoSync } from '@/lib/notes/sync/autoSync';
import { saveBlob, zipAndSave } from '@/lib/download';
import { useUnderlayDoc } from './hooks/useUnderlayDoc';
import { useNoteRecording } from './hooks/useNoteRecording';
import { useAudioPlayback } from './hooks/useAudioPlayback';
import { useOcrSearch } from './hooks/useOcrSearch';
import { useNoteSummarizer } from './hooks/useNoteSummarizer';
import { AudioBar } from './AudioBar';
import { SearchPanel } from './SearchPanel';
import { SummaryPanel } from './SummaryPanel';
import { ExportMenu } from './ExportMenu';

export function NoteEditorHost({ notebookId, onClose }: { notebookId: string; onClose(): void }) {
  const doc = useNoteDoc(notebookId, true, defaultNoteStore);
  const [searchOpen, setSearchOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // refs so the unmount cleanup below always sees the latest doc/notebook
  const docRef = useRef(doc);
  docRef.current = doc;
  const notebookRef = useRef(doc.notebook);
  notebookRef.current = doc.notebook;
  const backedUpRef = useRef(false);
  /** back up THIS note immediately (best-effort) instead of waiting for the
   * next sweep tick — the sweep's 15s quiet guard would otherwise skip the
   * just-edited note, delaying its backup ~75s. Runs once per editor
   * session, from either exit path (close button or browser back). */
  const backupOnExit = useCallback(() => {
    if (backedUpRef.current) return;
    backedUpRef.current = true;
    const nb = notebookRef.current;
    void (async () => {
      try {
        if (!nb || !driveIsConnected()) return;
        await docRef.current.flush();
        const res = await syncNotebookToDrive(nb);
        if (res.action === 'push') announceAutoSync('Note backed up to Google Drive.', true);
      } catch (err) {
        announceAutoSync(
          err instanceof Error ? `${err.message} — your note is saved on this device.` : 'Auto-backup failed — your note is saved on this device.',
          false,
        );
      }
    })();
  }, []);
  // the close button's exit AND browser-back (hashchange unmounts us without
  // touching onClose) both land here — no exit path skips the backup
  useEffect(() => backupOnExit, [backupOnExit]);
  const closeAndSync = useCallback(() => {
    backupOnExit();
    onClose();
  }, [backupOnExit, onClose]);
  // palm-rejection mode is a persisted preference — pencil users pick
  // "Pencil only" once and every future note honors it
  const [palm, setPalm] = useState<'auto' | 'strict' | 'off'>('auto');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('pdfeditor-palm-mode');
      if (saved === 'auto' || saved === 'strict' || saved === 'off') setPalm(saved);
      // pre-arm strict BEFORE the first stroke: pencils without hover events
      // (base iPads) are invisible until contact, so a resting palm would
      // draw on arrival. Timestamp outside the window — Auto users (window
      // based) are unaffected, strict (penSeen only) is armed immediately.
      if (saved === 'strict' && localStorage.getItem('pdfeditor-pen-seen') === '1') {
        void import('@winlinaung/ink-engine/core').then(({ notePenActivity }) => {
          notePenActivity(performance.now() - 10_000);
        });
      }
    } catch {
      // storage unavailable — default 'auto'
    }
  }, []);
  const onPalmChange = useCallback((mode: 'auto' | 'strict' | 'off') => {
    setPalm(mode);
    try {
      localStorage.setItem('pdfeditor-palm-mode', mode);
    } catch {
      // storage unavailable — session-only
    }
  }, []);
  const onPenSeen = useCallback(() => {
    try {
      localStorage.setItem('pdfeditor-pen-seen', '1');
    } catch {
      // storage unavailable — session-only arming
    }
  }, []);
  const ocr = useOcrSearch(doc.pages);
  const summarizer = useNoteSummarizer(doc.pages);

  /** place the summary on a fresh page (page id comes back from addPage) */
  const insertSummaryPage = useCallback(async () => {
    const text = summarizer.summary;
    if (!text) return;
    const pageId = await doc.addPage();
    if (!pageId) return;
    doc.mutatePage(pageId, (draft) => ({
      ...draft,
      texts: [{ id: newId(), x: 0.08, y: 0.06, wFrac: 0.84, fontSizeFrac: 0.032, color: '#1f2937', text }],
    }));
  }, [doc, summarizer.summary]);

  // all underlay pages of a notebook share one PDF asset
  const underlayAssetId = useMemo(
    () => doc.pages.find((p) => p.underlay)?.underlay?.assetId ?? null,
    [doc.pages],
  );
  // pdfjs's proxy satisfies the package's structural UnderlayDoc at runtime;
  // the cast bridges pdfjs's richer render-parameters type at the boundary
  const underlayDoc = useUnderlayDoc(underlayAssetId) as unknown as import('@winlinaung/ink-engine/web').UnderlayDoc | null;

  // audio: recording lifecycle + playback (recordings are notebook-scoped)
  const playback = useAudioPlayback();
  const onRecordingSaved = useCallback(
    (rec: { id: string; mime: string; blob: Blob }) => {
      void doc.attachAudio(rec.id);
    },
    [doc],
  );
  const recording = useNoteRecording(doc.notebook?.id ?? '', onRecordingSaved);

  /** applied before a committed stroke is stored: link the active recording */
  const decorateStroke = useCallback(
    (stroke: NoteStroke): NoteStroke => {
      if (recording.activeRecordingId && recording.state === 'recording') {
        stroke.audioId = recording.activeRecordingId;
      } else {
        delete stroke.audioId;
        delete stroke.t0;
        delete stroke.t1;
      }
      return stroke;
    },
    [recording.activeRecordingId, recording.state],
  );

  /** tap-to-seek (Notability's signature): a stroke recorded during audio
   * playback jumps the recording to that stroke's start */
  const onStrokeSelect = useCallback(
    (stroke: NoteStroke | null) => {
      if (!stroke) return;
      if (stroke.audioId && stroke.t0 != null) {
        void playback.load(stroke.audioId).then(() => playback.play(stroke.t0));
      }
    },
    [playback.load, playback.play],
  );

  // exports — PDF flatten, audio download, backup bundle
  const exportPdf = useCallback(async () => {
    if (!doc.notebook || doc.pages.length === 0) return;
    const blob = await exportNotebookToPdf({
      paper: doc.notebook.paper,
      ruled: doc.notebook.ruled,
      pages: doc.pages,
      loadUnderlayBytes: async (assetId) => {
        const rec = await getAsset(assetId);
        if (!rec) return null;
        return new Uint8Array(await rec.blob.arrayBuffer());
      },
      loadImageBytes: async (assetId) => {
        const rec = await getAsset(assetId);
        if (!rec) return null;
        return new Uint8Array(await rec.blob.arrayBuffer());
      },
    });
    saveBlob(blob, `${doc.notebook.name.replace(/[^\w-]+/g, '-')}.pdf`);
  }, [doc.notebook, doc.pages]);

  const backupZip = useCallback(async () => {
    if (!doc.notebook) return;
    const assets = await collectNotebookAssets(doc.notebook, doc.pages);
    const zip = await buildBackupZip(doc.notebook, doc.pages, assets);
    saveBlob(zip, `${doc.notebook.name.replace(/[^\w-]+/g, '-')}-backup.zip`);
  }, [doc.notebook, doc.pages]);

  const downloadAudio = useCallback(async () => {
    if (!doc.notebook || doc.notebook.audioIds.length === 0) return;
    const recs = await Promise.all(doc.notebook.audioIds.map((id) => getAsset(id)));
    const present = recs.filter((r): r is NonNullable<typeof r> => r !== null);
    if (present.length === 1) {
      saveBlob(present[0].blob, `recording.${mimeToExt(present[0].mime)}`);
    } else if (present.length > 1) {
      await zipAndSave(
        present.map((r, i) => ({ name: `recording-${i + 1}.${mimeToExt(r.mime)}`, blob: r.blob })),
        'recordings.zip',
      );
    }
  }, [doc.notebook]);

  return (
    <NoteEditor
      doc={doc}
      onClose={closeAndSync}
      underlayDoc={underlayDoc}
      onInsertPdf={(file) => {
        void (async () => {
          try {
            if (!doc.notebook) return;
            const pages = await preparePdfPages(file, doc.notebook.id);
            await doc.addPages(pages); // navigates to the first appended page
          } catch {
            window.alert('Could not add that PDF. Try a different file.');
          }
        })();
      }}
      clock={recording.clockMs}
      palmRejection={palm}
      onPalmRejectionChange={onPalmChange}
      onPenSeen={onPenSeen}
      decorateStroke={decorateStroke}
      onStrokeSelect={onStrokeSelect}
      topBarExtras={
        <>
          <button
            type="button"
            onClick={() => {
              setSummaryOpen(false);
              setSearchOpen(true);
            }}
            aria-label="Search note"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <FileSearch className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setSummaryOpen(true);
            }}
            aria-label="Summarize note"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </button>
          <ExportMenu onExportPdf={exportPdf} onBackupZip={backupZip} onDownloadAudio={downloadAudio} />
        </>
      }
      stageOverlay={
        searchOpen ? (
          <SearchPanel ocr={ocr} onJump={doc.setPageIndex} onClose={() => setSearchOpen(false)} />
        ) : summaryOpen ? (
          <SummaryPanel
            summarizer={summarizer}
            notebookName={doc.notebook?.name ?? ''}
            onInsertPage={insertSummaryPage}
            onClose={() => setSummaryOpen(false)}
          />
        ) : null
      }
      bottomBar={
        <AudioBar
          supported={recording.supported}
          state={recording.state}
          elapsedMs={recording.elapsedMs}
          activeRecordingId={recording.activeRecordingId}
          recordings={(doc.notebook?.audioIds ?? []).map((id, i) => ({ id, label: `Recording ${i + 1}` }))}
          playing={playback.playing}
          positionMs={playback.positionMs}
          durationMs={playback.durationMs}
          rate={playback.rate}
          loadedAssetId={playback.loadedAssetId}
          onStart={() => void recording.start()}
          onPauseRecording={recording.pause}
          onResumeRecording={recording.resume}
          onStopRecording={recording.stop}
          onDiscardRecording={recording.discard}
          onTogglePlay={() => (playback.playing ? playback.pause() : playback.play())}
          onSeek={playback.seek}
          onRate={playback.setRate}
          onSelectRecording={(id) => void playback.load(id).then(() => playback.play(0))}
        />
      }
    />
  );
}
