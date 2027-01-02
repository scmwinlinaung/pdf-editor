'use client';

import type { Dispatch, SetStateAction } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Images,
  Lock,
  Mic,
  LockOpen,
  MoreHorizontal,
  Move,
  MousePointerClick,
  Pencil,
  PenLine,
  Printer,
  Redo2,
  Search,
  ShieldCheck,
  Stamp,
  Trash2,
  Type,
  Undo2,
  X as XIcon,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ToolbarMenu } from './ToolbarMenu';
import { toolBtn } from './styles';
import type { EditorItem } from '@/lib/tools/annotate';
import { Button } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { SHARED_TOOL_UI } from '@/i18n/toolUi/shared';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

export type EditorTool = 'move' | 'edittext' | 'editimages' | 'draw';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2.5;

export interface VoiceToolbarApi {
  supported: boolean;
  recording: boolean;
  /** model loading / transcribing — button is disabled while busy */
  busy: boolean;
  onToggle: () => void;
}

interface EditorToolbarProps {
  mode: 'sign' | 'edit';
  tool: EditorTool;
  setTool: Dispatch<SetStateAction<EditorTool>>;
  setStroke: Dispatch<SetStateAction<Array<{ xFrac: number; yFrac: number }> | null>>;
  setSelectedId: (id: string | null) => void;
  placingId: string | null;
  setPlacingId: (id: string | null) => void;
  addText: () => void;
  addWhiteOut: () => void;
  addCross: () => void;
  addImageFile: (file: File) => void;
  cancelCrop: () => void;
  setSignPadOpen: Dispatch<SetStateAction<boolean>>;
  setStampPadOpen: Dispatch<SetStateAction<boolean>>;
  items: EditorItem[];
  selected: EditorItem | null;
  selectedId: string | null;
  removeItem: (id: string) => void;
  duplicateSelected: () => void;
  reorderSelected: (dir: 'front' | 'back') => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  handOff: (slug: string) => void;
  searchOpen: boolean;
  setSearchOpen: Dispatch<SetStateAction<boolean>>;
  redactOpen: boolean;
  setRedactOpen: Dispatch<SetStateAction<boolean>>;
  zoom: number;
  setZoom: Dispatch<SetStateAction<number>>;
  pageIdx: number;
  numPages: number;
  setPageIdx: Dispatch<SetStateAction<number>>;
  onDone?: () => void;
  doneDisabled?: boolean;
  doneLabel?: string;
  onToolbarPointerDown?: () => void;
  voice?: VoiceToolbarApi;
  /** present → the Convert menu becomes a direct Export menu that flattens
   * the CURRENT edits into the download (no handoff, no download-first) */
  onExport?: (kind: 'pdf' | 'word' | 'excel') => void;
  /** present → renders a direct Print button that flattens current edits and
   * opens the browser's native print dialog */
  onPrint?: () => void;
  exportBusy?: boolean;
}

/** pdfmaster-parity editor toolbar: tools, history, handoff menus, zoom, page nav. */
export function EditorToolbar({
  mode,
  tool,
  setTool,
  setStroke,
  setSelectedId,
  placingId,
  setPlacingId,
  addText,
  addWhiteOut,
  addCross,
  addImageFile,
  cancelCrop,
  setSignPadOpen,
  setStampPadOpen,
  items,
  selected,
  selectedId,
  removeItem,
  duplicateSelected,
  reorderSelected,
  canUndo,
  canRedo,
  undo,
  redo,
  handOff,
  searchOpen,
  setSearchOpen,
  redactOpen,
  setRedactOpen,
  zoom,
  setZoom,
  pageIdx,
  numPages,
  setPageIdx,
  onDone,
  doneDisabled,
  doneLabel = 'Done',
  onToolbarPointerDown,
  voice,
  onExport,
  onPrint,
  exportBusy = false,
}: EditorToolbarProps) {
  const { locale } = useLocale();
  const ui = EDITOR_TOOLS_UI[locale];
  return (
    // relative + z keeps the dropdowns above the scrollable page area — iOS
    // Safari paints composited overflow-auto siblings over positioned menus
    // that don't sit in their own stacking context
    // phones: single scrollable tool strip (the wrapped grid ate 5 rows of
    // a phone screen); ≥md keeps the wrapped grid
    <div
      data-editor-toolbar="true"
      onPointerDown={() => onToolbarPointerDown?.()}
      className="relative z-30 flex flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm [scrollbar-width:none] md:flex-wrap md:overflow-visible [&::-webkit-scrollbar]:hidden"
    >
      <button type="button" onClick={() => { setTool('move'); setStroke(null); }} className={toolBtn(tool === 'move' && !placingId)} title={ui.tbMoveTitle}>
        <Move className="h-5 w-5" aria-hidden="true" />
        {ui.tbMove}
      </button>
      {mode === 'edit' && (
        <>
          <button
            type="button"
            onClick={() => { setSelectedId(null); setPlacingId(null); setStroke(null); setTool((t) => (t === 'edittext' ? 'move' : 'edittext')); }}
            aria-pressed={tool === 'edittext'}
            className={toolBtn(tool === 'edittext')}
            title={ui.tbEditTextTitle}
          >
            <MousePointerClick className="h-5 w-5" aria-hidden="true" />
            {ui.tbEditText}
          </button>
          <button type="button" onClick={addText} className={toolBtn(false)} title={ui.tbAddTextTitle}>
            <Type className="h-5 w-5" aria-hidden="true" />
            {ui.tbAddText}
          </button>
          <button type="button" onClick={addWhiteOut} className={toolBtn(false)} title={ui.tbEraserTitle}>
            <Eraser className="h-5 w-5" aria-hidden="true" />
            {ui.tbEraser}
          </button>
          <button
            type="button"
            onClick={() => { setSelectedId(null); setPlacingId(null); setStroke(null); setTool((t) => (t === 'draw' ? 'move' : 'draw')); }}
            aria-pressed={tool === 'draw'}
            className={toolBtn(tool === 'draw')}
            title={ui.tbPencilTitle}
          >
            <Pencil className="h-5 w-5" aria-hidden="true" />
            {ui.tbPencil}
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setPlacingId(null);
              cancelCrop();
              setStroke(null);
              setTool((t) => (t === 'editimages' ? 'move' : 'editimages'));
            }}
            aria-pressed={tool === 'editimages'}
            className={toolBtn(tool === 'editimages')}
            title={ui.tbEditObjectTitle}
          >
            <Images className="h-5 w-5" aria-hidden="true" />
            {ui.tbEditObject}
          </button>
        </>
      )}
      <label className={`${toolBtn(false)} cursor-pointer`} title={ui.tbAddImageTitle}>
        <ImageIcon className="h-5 w-5" aria-hidden="true" />
        {ui.tbAddImage}
        <input
          type="file"
          accept="image/png,image/jpeg"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) addImageFile(f);
            e.target.value = '';
          }}
        />
      </label>
      <button type="button" onClick={() => setSignPadOpen(true)} className={toolBtn(false)} title={ui.tbSignTitle}>
        <PenLine className="h-5 w-5" aria-hidden="true" />
        {ui.tbSign}
      </button>
      {mode === 'edit' && (
        <button type="button" onClick={addCross} className={toolBtn(false)} title={ui.tbCrossTitle}>
          <XIcon className="h-5 w-5" aria-hidden="true" />
          {ui.tbCross}
        </button>
      )}
      {mode === 'edit' && (
        <button type="button" onClick={() => setStampPadOpen(true)} className={toolBtn(false)} title={ui.tbStampTitle}>
          <Stamp className="h-5 w-5" aria-hidden="true" />
          {ui.tbStamp}
        </button>
      )}
      {mode === 'edit' && (
        <button
          type="button"
          onClick={() => setRedactOpen((o) => !o)}
          aria-pressed={redactOpen}
          className={toolBtn(redactOpen)}
          title={ui.tbRedactTitle}
        >
          <EyeOff className="h-5 w-5" aria-hidden="true" />
          {ui.tbRedact}
        </button>
      )}
      <ToolbarMenu
        label={ui.tbMore}
        icon={<MoreHorizontal className="h-5 w-5" aria-hidden="true" />}
        title={ui.tbMoreTitle}
        items={[
          { label: ui.tbDuplicate, icon: <Copy className="h-4 w-4" aria-hidden="true" />, disabled: !selected, onSelect: duplicateSelected, title: ui.tbDuplicateTitle },
          {
            label: ui.tbStack,
            icon: <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />,
            disabled: !selected,
            onSelect: () => {
              if (!selected) return;
              reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front');
            },
            title: ui.tbStackTitle,
          },
          { label: ui.tbDelete, icon: <Trash2 className="h-4 w-4" aria-hidden="true" />, disabled: !selected, onSelect: () => selectedId && removeItem(selectedId), title: ui.tbDeleteTitle },
        ]}
      />

      <div className="mx-1 hidden h-8 w-px shrink-0 bg-slate-200 sm:block" />

      <button
        type="button"
        onClick={undo}
        disabled={!canUndo}
        title={ui.tbUndoTitle}
        aria-label={ui.tbUndo}
        className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
      >
        <Undo2 className="h-4.5 w-4.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={redo}
        disabled={!canRedo}
        title={ui.tbRedoTitle}
        aria-label={ui.tbRedo}
        className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
      >
        <Redo2 className="h-4.5 w-4.5" aria-hidden="true" />
      </button>

      <div className="mx-1 hidden h-8 w-px shrink-0 bg-slate-200 sm:block" />

      {onExport ? (
        <ToolbarMenu
          label={exportBusy ? ui.tbExporting : ui.tbExport}
          icon={<ArrowDownToLine className="h-5 w-5" aria-hidden="true" />}
          title={ui.tbExportTitle}
          disabled={exportBusy}
          items={[
            { label: ui.tbExportPdf, icon: <FileText className="h-4 w-4" aria-hidden="true" />, onSelect: () => onExport('pdf') },
            { label: ui.tbExportWord, icon: <FileText className="h-4 w-4" aria-hidden="true" />, onSelect: () => onExport('word') },
            { label: ui.tbExportExcel, icon: <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />, onSelect: () => onExport('excel') },
          ]}
        />
      ) : (
        <ToolbarMenu
          label={ui.tbConvert}
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
          title={items.length > 0 ? ui.tbConvertTitleDirty : ui.tbConvertTitleClean}
          disabled={items.length > 0}
          items={[
            { label: ui.tbToWord, icon: <FileText className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/pdf-to-word/') },
            { label: ui.tbToExcel, icon: <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/pdf-to-excel/') },
          ]}
        />
      )}
      {onPrint && (
        <button
          type="button"
          onClick={onPrint}
          disabled={exportBusy}
          className={`${toolBtn(false)} disabled:text-slate-300`}
          title={ui.tbPrintTitle}
        >
          <Printer className="h-5 w-5" aria-hidden="true" />
          {ui.tbPrint}
        </button>
      )}
      <ToolbarMenu
        label={ui.tbSecure}
        icon={<Lock className="h-5 w-5" aria-hidden="true" />}
        title={items.length > 0 ? ui.tbSecureTitleDirty : ui.tbSecureTitleClean}
        disabled={items.length > 0}
        items={[
          { label: ui.tbPasswordProtect, icon: <Lock className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/protect-pdf/') },
          { label: ui.tbRemovePassword, icon: <LockOpen className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/unlock-pdf/') },
          { label: ui.tbQuantumEncrypt, icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/post-quantum-encryption/') },
        ]}
      />
      <button
        type="button"
        onClick={() => setSearchOpen((o) => !o)}
        aria-pressed={searchOpen}
        className={toolBtn(searchOpen)}
        title={ui.tbSearchTitle}
      >
        <Search className="h-5 w-5" aria-hidden="true" />
        {ui.tbSearch}
      </button>
      {voice && voice.supported && (
        <button
          type="button"
          onClick={voice.onToggle}
          aria-pressed={voice.recording}
          className={`${toolBtn(voice.recording)} ${voice.busy ? 'disabled:text-slate-300' : ''}`}
          disabled={voice.busy}
          title={voice.recording ? ui.tbVoiceTitleStop : ui.tbVoiceTitleStart}
        >
          <Mic className="h-5 w-5" aria-hidden="true" />
          {ui.tbVoice}
        </button>
      )}

      {/* zoom */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - 0.25))}
          disabled={zoom <= ZOOM_MIN}
          title={ui.tbZoomOut}
          aria-label={ui.tbZoomOut}
          className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <ZoomOut className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          title={ui.tbZoomReset}
          className="min-w-12 rounded-lg px-1 py-2 text-center text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + 0.25))}
          disabled={zoom >= ZOOM_MAX}
          title={ui.tbZoomIn}
          aria-label={ui.tbZoomIn}
          className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <ZoomIn className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </div>

      {/* page nav */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
          disabled={pageIdx === 0}
          aria-label={SHARED_TOOL_UI[locale].prevPage}
          className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="min-w-16 text-center text-xs font-medium text-slate-600">
          {numPages > 0 ? `${pageIdx + 1} / ${numPages}` : '…'}
        </span>
        <button
          type="button"
          onClick={() => setPageIdx((p) => Math.min(numPages - 1, p + 1))}
          disabled={pageIdx >= numPages - 1}
          aria-label={SHARED_TOOL_UI[locale].nextPage}
          className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {onDone && (
        <Button
          size="md"
          onClick={onDone}
          disabled={doneDisabled}
          className="ml-auto shrink-0 rounded-lg px-5 py-2.5 text-sm"
        >
          <Check className="h-4 w-4" aria-hidden="true" />
          {doneLabel}
        </Button>
      )}
    </div>
  );
}
