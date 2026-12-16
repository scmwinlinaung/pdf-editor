'use client';

// NoteEditor — fullscreen notes surface. Owns tool/style/zoom state and
// wires CanvasStage to useNoteDoc's single mutation path. Undo/redo via
// Cmd/Ctrl+Z (+Shift). Autosaves through the debounced page saver.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronUp, FileSearch, Pen, Redo2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { InkStyle, NoteTool } from '@/lib/ink/types';
import { inkCounters } from '@/lib/ink/engine';
import { DEFAULT_RULER, type RulerState } from '@/lib/ink/ruler';
import type { NotePage, NoteShapeItem, NoteStroke, NoteTextItem, ShapeKind } from '@/lib/notes/model';
import type { EraseUpdate } from '@/lib/ink/erase';
import { exportNotebookToPdf } from '@/lib/notes/exportPdf';
import { buildBackupZip, collectNotebookAssets } from '@/lib/notes/backup';
import { getAsset } from '@/lib/notes/store';
import { mimeToExt } from '@/lib/notes/audioTimeline';
import { saveBlob, zipAndSave } from '@/lib/download';
import { useNoteDoc } from './hooks/useNoteDoc';
import { useUnderlayDoc } from './hooks/useUnderlayDoc';
import { useNoteRecording } from './hooks/useNoteRecording';
import { useAudioPlayback } from './hooks/useAudioPlayback';
import { useOcrSearch } from './hooks/useOcrSearch';
import { CanvasStage } from './CanvasStage';
import { ToolDock } from './ToolDock';
import { PageRail } from './PageRail';
import { AudioBar } from './AudioBar';
import { SearchPanel } from './SearchPanel';
import { ExportMenu } from './ExportMenu';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;

export function NoteEditor({ notebookId, onClose }: { notebookId: string; onClose(): void }) {
  const doc = useNoteDoc(notebookId, true);
  const [tool, setTool] = useState<NoteTool>('pen');
  const [style, setStyle] = useState<InkStyle>({ kind: 'pen', color: '#1f2937', widthFrac: 0.004 });
  const [palmRejection, setPalmRejection] = useState<'auto' | 'off'>('auto');
  const [zoom, setZoom] = useState(1);
  const [selectedStrokeId, setSelectedStrokeId] = useState<string | null>(null);
  const [shapeKind, setShapeKind] = useState<ShapeKind>('line');
  // drawing straightedge (session-level; position survives toggle off/on)
  const [ruler, setRuler] = useState<RulerState | null>(null);
  const [rulerOn, setRulerOn] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const activeRuler = rulerOn ? ruler ?? DEFAULT_RULER : null;
  const [searchOpen, setSearchOpen] = useState(false);
  const ocr = useOcrSearch(doc.pages);

  // all underlay pages of a notebook share one PDF asset
  const underlayAssetId = useMemo(
    () => doc.pages.find((p) => p.underlay)?.underlay?.assetId ?? null,
    [doc.pages],
  );
  const underlayDoc = useUnderlayDoc(underlayAssetId);

  // PDF-backed thumbnail for the page rail (falls back to stroke raster)
  const renderThumb = useCallback(
    async (page: NotePage): Promise<string | null> => {
      if (!page.underlay || !underlayDoc) return null;
      try {
        const pdfPage = await underlayDoc.getPage(page.underlay.pageIndex + 1);
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: 160 / base.width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await pdfPage.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
        pdfPage.cleanup();
        return canvas.toDataURL('image/jpeg', 0.7);
      } catch {
        return null;
      }
    },
    [underlayDoc],
  );

  // audio: recording lifecycle + playback (recordings are notebook-scoped)
  const playback = useAudioPlayback();
  const onRecordingSaved = useCallback(
    (rec: { id: string; mime: string; blob: Blob }) => {
      void doc.attachAudio(rec.id);
    },
    [doc],
  );
  const recording = useNoteRecording(doc.notebook?.id ?? '', onRecordingSaved);
  const clock = recording.clockMs;

  const handleToolChange = useCallback((t: NoteTool) => {
    setTool(t);
    setSelectedStrokeId(null);
    if (t === 'pen' || t === 'highlighter') {
      setStyle((s) => ({ ...s, kind: t === 'pen' ? 'pen' : 'highlighter' }));
    }
  }, []);

  const commitStroke = useCallback(
    (stroke: NoteStroke) => {
      if (!doc.activePage) return;
      // link the stroke to the active recording (t0/t1 already recorded via clock)
      if (recording.activeRecordingId && recording.state === 'recording') {
        stroke.audioId = recording.activeRecordingId;
      } else {
        delete stroke.audioId;
        delete stroke.t0;
        delete stroke.t1;
      }
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, strokes: [...draft.strokes, stroke] }));
    },
    [doc, recording.activeRecordingId, recording.state],
  );

  const eraseStart = useCallback(() => {
    if (!doc.activePage) return;
    doc.mutatePage(doc.activePage.id, (d) => d, { undo: 'snapshot' });
  }, [doc]);

  const eraseStrokes = useCallback(
    (update: EraseUpdate) => {
      if (!doc.activePage) return;
      const dead = new Set(update.removedIds);
      doc.mutatePage(
        doc.activePage.id,
        (draft) => ({
          ...draft,
          strokes: [...draft.strokes.filter((s) => !dead.has(s.id)), ...update.added],
          shapes: draft.shapes.filter((sh) => !dead.has(sh.id)),
        }),
        { undo: 'none' },
      );
      if (selectedStrokeId && dead.has(selectedStrokeId)) setSelectedStrokeId(null);
    },
    [doc, selectedStrokeId],
  );

  const deleteSelection = useCallback(() => {
    if (!doc.activePage || !selectedStrokeId) return;
    doc.mutatePage(doc.activePage.id, (draft) => ({
      ...draft,
      strokes: draft.strokes.filter((s) => s.id !== selectedStrokeId),
    }));
    setSelectedStrokeId(null);
  }, [doc, selectedStrokeId]);

  // tap-to-seek (Notability's signature): tapping a stroke recorded during
  // audio playback jumps the recording to that stroke's start
  const handleSelect = useCallback(
    (strokeId: string | null) => {
      setSelectedStrokeId(strokeId);
      if (!strokeId || !doc.activePage) return;
      const stroke = doc.activePage.strokes.find((s) => s.id === strokeId);
      if (stroke?.audioId && stroke.t0 != null) {
        void playback.load(stroke.audioId).then(() => playback.play(stroke.t0));
      }
    },
    [doc.activePage, playback.load, playback.play],
  );

  const commitText = useCallback(
    (item: NoteTextItem) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, texts: [...draft.texts, item] }));
    },
    [doc],
  );
  const updateText = useCallback(
    (id: string, text: string) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        texts: draft.texts.map((t) => (t.id === id ? { ...t, text } : t)),
      }));
    },
    [doc],
  );
  const deleteText = useCallback(
    (id: string) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({
        ...draft,
        texts: draft.texts.filter((t) => t.id !== id),
      }));
    },
    [doc],
  );
  const commitShape = useCallback(
    (shape: NoteShapeItem) => {
      if (!doc.activePage) return;
      doc.mutatePage(doc.activePage.id, (draft) => ({ ...draft, shapes: [...draft.shapes, shape] }));
    },
    [doc],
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

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doc.redo();
        else doc.undo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const el = document.activeElement;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
        if (selectedStrokeId) {
          e.preventDefault();
          deleteSelection();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doc, selectedStrokeId, deleteSelection]);

  // flush pending writes when the editor unmounts
  useEffect(() => {
    return () => {
      void doc.flush();
    };
    // doc.flush identity changes with notebook — read latest via ref pattern
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // e2e test hook — read-only stroke info for browser tests
  useEffect(() => {
    (window as unknown as { __notesDebug?: unknown }).__notesDebug = {
      strokes: () =>
        doc.activePage?.strokes.map((s) => ({ hasAudio: Boolean(s.audioId), t0: s.t0 ?? null })) ?? [],
      texts: () => doc.activePage?.texts.map((t) => t.text) ?? [],
      shapes: () => doc.activePage?.shapes.length ?? 0,
      ink: { ...inkCounters },
    };
  });

  // ink diagnostics overlay (?inkdebug) — per-path stroke counters, live
  const [inkDebug] = useState(
    () => typeof window !== 'undefined' && window.location.search.includes('inkdebug'),
  );
  useEffect(() => {
    if (!inkDebug) return;
    const timer = setInterval(() => {
      const el = document.getElementById('ink-debug');
      if (el) el.textContent = Object.entries(inkCounters).map(([k, v]) => `${k}:${v}`).join('  ');
    }, 300);
    return () => clearInterval(timer);
  }, [inkDebug]);

  if (!doc.ready || !doc.notebook || !doc.activePage) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
        <p className="animate-pulse text-sm text-slate-400">Loading note…</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white">
      {/* top bar */}
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-slate-200 px-3">
        <button
          type="button"
          onClick={() => {
            void doc.flush().then(onClose);
          }}
          aria-label="Back to notes"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <input
          value={doc.notebook.name}
          onChange={(e) => void doc.rename(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border-none bg-transparent px-2 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
          aria-label="Note name"
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={doc.undo}
            disabled={!doc.canUndo}
            aria-label="Undo"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <Undo2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={doc.redo}
            disabled={!doc.canRedo}
            aria-label="Redo"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <Redo2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - 0.25) * 4) / 4))}
            disabled={zoom <= ZOOM_MIN}
            aria-label="Zoom out"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ZoomOut className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Fit width"
            className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + 0.25) * 4) / 4))}
            disabled={zoom >= ZOOM_MAX}
            aria-label="Zoom in"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          >
            <ZoomIn className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="ml-1 hidden text-xs text-slate-400 sm:inline">
            Page {doc.pageIndex + 1}/{doc.pages.length}
          </span>
          <span className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search note"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          >
            <FileSearch className="h-5 w-5" aria-hidden="true" />
          </button>
          <ExportMenu onExportPdf={exportPdf} onBackupZip={backupZip} onDownloadAudio={downloadAudio} />
        </div>
      </div>

      {/* body */}
      <div className="flex min-h-0 flex-1">
        <PageRail
          pages={doc.pages}
          pageIndex={doc.pageIndex}
          onSelect={doc.setPageIndex}
          onAdd={() => void doc.addPage()}
          onDuplicate={(id) => void doc.duplicatePage(id)}
          onDelete={(id) => void doc.removePage(id)}
          renderThumb={renderThumb}
        />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <CanvasStage
            page={doc.activePage}
            tool={tool}
            style={style}
            palmRejection={palmRejection}
            zoom={zoom}
            ruled={doc.notebook.ruled}
            underlayDoc={underlayDoc}
            shapeKind={shapeKind}
            ruler={activeRuler}
            onRulerChange={setRuler}
            clock={clock}
            onCommitStroke={commitStroke}
            onEraseStart={eraseStart}
            onErase={eraseStrokes}
            onSelect={handleSelect}
            onCommitText={commitText}
            onUpdateText={updateText}
            onDeleteText={deleteText}
            onCommitShape={commitShape}
          />
          {searchOpen && (
            <SearchPanel ocr={ocr} onJump={doc.setPageIndex} onClose={() => setSearchOpen(false)} />
          )}
          {!dockHidden && (
            <ToolDock
              tool={tool}
              style={style}
              shapeKind={shapeKind}
              palmRejection={palmRejection}
              rulerOn={rulerOn}
              hasSelection={Boolean(selectedStrokeId) && tool === 'select'}
              onToolChange={handleToolChange}
              onStyleChange={setStyle}
              onShapeKindChange={setShapeKind}
              onPalmChange={setPalmRejection}
              onRulerToggle={setRulerOn}
              onHide={() => setDockHidden(true)}
              onDeleteSelection={deleteSelection}
            />
          )}
          {dockHidden && (
            <button
              type="button"
              onClick={() => setDockHidden(false)}
              aria-label="Show toolbar"
              title="Show toolbar"
              className="absolute bottom-3 right-3 z-10 rounded-full bg-slate-900/70 p-2.5 text-white shadow-lg hover:bg-slate-900"
            >
              <ChevronUp className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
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
        </div>
      </div>

      {/* hint for first-time users, dismissible */}
      {doc.pages.length === 1 && doc.activePage.strokes.length === 0 && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center opacity-40">
          <Pen className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-600">Write here — it autosaves as you go</p>
        </div>
      )}

      {/* ink diagnostics (?inkdebug): counter per commit/drop path */}
      {inkDebug && (
        <div
          id="ink-debug"
          className="fixed bottom-2 left-2 z-[100] max-w-full overflow-hidden rounded bg-black/70 px-2 py-1 font-mono text-[10px] text-white"
        />
      )}
    </div>
  );
}
