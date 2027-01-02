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
      <button type="button" onClick={() => { setTool('move'); setStroke(null); }} className={toolBtn(tool === 'move' && !placingId)} title="Select and move items">
        <Move className="h-5 w-5" aria-hidden="true" />
        Move
      </button>
      {mode === 'edit' && (
        <>
          <button
            type="button"
            onClick={() => { setSelectedId(null); setPlacingId(null); setStroke(null); setTool((t) => (t === 'edittext' ? 'move' : 'edittext')); }}
            aria-pressed={tool === 'edittext'}
            className={toolBtn(tool === 'edittext')}
            title="Edit the PDF's existing text"
          >
            <MousePointerClick className="h-5 w-5" aria-hidden="true" />
            Edit Text
          </button>
          <button type="button" onClick={addText} className={toolBtn(false)} title="Add a new text box">
            <Type className="h-5 w-5" aria-hidden="true" />
            Add Text
          </button>
          <button type="button" onClick={addWhiteOut} className={toolBtn(false)} title="Erase content with an opaque box">
            <Eraser className="h-5 w-5" aria-hidden="true" />
            Eraser
          </button>
          <button
            type="button"
            onClick={() => { setSelectedId(null); setPlacingId(null); setStroke(null); setTool((t) => (t === 'draw' ? 'move' : 'draw')); }}
            aria-pressed={tool === 'draw'}
            className={toolBtn(tool === 'draw')}
            title="Draw freely on the page"
          >
            <Pencil className="h-5 w-5" aria-hidden="true" />
            Pencil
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
            title="Replace, cover, or delete images already on the page"
          >
            <Images className="h-5 w-5" aria-hidden="true" />
            Edit Object
          </button>
        </>
      )}
      <label className={`${toolBtn(false)} cursor-pointer`} title="Insert an image">
        <ImageIcon className="h-5 w-5" aria-hidden="true" />
        Add Image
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
      <button type="button" onClick={() => setSignPadOpen(true)} className={toolBtn(false)} title="Add a signature">
        <PenLine className="h-5 w-5" aria-hidden="true" />
        Sign
      </button>
      {mode === 'edit' && (
        <button type="button" onClick={addCross} className={toolBtn(false)} title="Mark an X over content">
          <XIcon className="h-5 w-5" aria-hidden="true" />
          Cross
        </button>
      )}
      {mode === 'edit' && (
        <button type="button" onClick={() => setStampPadOpen(true)} className={toolBtn(false)} title="Create and place a rubber stamp">
          <Stamp className="h-5 w-5" aria-hidden="true" />
          Stamp
        </button>
      )}
      {mode === 'edit' && (
        <button
          type="button"
          onClick={() => setRedactOpen((o) => !o)}
          aria-pressed={redactOpen}
          className={toolBtn(redactOpen)}
          title="Find and permanently redact sensitive info"
        >
          <EyeOff className="h-5 w-5" aria-hidden="true" />
          Redact
        </button>
      )}
      <ToolbarMenu
        label="More"
        icon={<MoreHorizontal className="h-5 w-5" aria-hidden="true" />}
        title="More actions"
        items={[
          { label: 'Duplicate selected', icon: <Copy className="h-4 w-4" aria-hidden="true" />, disabled: !selected, onSelect: duplicateSelected, title: 'Duplicate the selected item' },
          {
            label: 'Stack front/back',
            icon: <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />,
            disabled: !selected,
            onSelect: () => {
              if (!selected) return;
              reorderSelected(items.indexOf(selected) === items.length - 1 ? 'back' : 'front');
            },
            title: 'Change stacking order of the selected item',
          },
          { label: 'Delete selected', icon: <Trash2 className="h-4 w-4" aria-hidden="true" />, disabled: !selected, onSelect: () => selectedId && removeItem(selectedId), title: 'Delete the selected item' },
        ]}
      />

      <div className="mx-1 hidden h-8 w-px shrink-0 bg-slate-200 sm:block" />

      <button
        type="button"
        onClick={undo}
        disabled={!canUndo}
        title="Undo (Ctrl+Z)"
        aria-label="Undo"
        className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
      >
        <Undo2 className="h-4.5 w-4.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={redo}
        disabled={!canRedo}
        title="Redo (Ctrl+Shift+Z)"
        aria-label="Redo"
        className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
      >
        <Redo2 className="h-4.5 w-4.5" aria-hidden="true" />
      </button>

      <div className="mx-1 hidden h-8 w-px shrink-0 bg-slate-200 sm:block" />

      {onExport ? (
        <ToolbarMenu
          label={exportBusy ? 'Exporting…' : 'Export'}
          icon={<ArrowDownToLine className="h-5 w-5" aria-hidden="true" />}
          title="Download this PDF — with your edits — as PDF, Word, or Excel"
          disabled={exportBusy}
          items={[
            { label: 'Export PDF', icon: <FileText className="h-4 w-4" aria-hidden="true" />, onSelect: () => onExport('pdf') },
            { label: 'Export Word (.docx)', icon: <FileText className="h-4 w-4" aria-hidden="true" />, onSelect: () => onExport('word') },
            { label: 'Export Excel (.xlsx)', icon: <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />, onSelect: () => onExport('excel') },
          ]}
        />
      ) : (
        <ToolbarMenu
          label="Convert"
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
          title={items.length > 0 ? 'Download your edited PDF first, then convert it' : 'Convert this PDF to Word or Excel'}
          disabled={items.length > 0}
          items={[
            { label: 'To Word…', icon: <FileText className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/pdf-to-word/') },
            { label: 'To Excel…', icon: <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/pdf-to-excel/') },
          ]}
        />
      )}
      {onPrint && (
        <button
          type="button"
          onClick={onPrint}
          disabled={exportBusy}
          className={`${toolBtn(false)} disabled:text-slate-300`}
          title="Print this PDF with your edits"
        >
          <Printer className="h-5 w-5" aria-hidden="true" />
          Print
        </button>
      )}
      <ToolbarMenu
        label="Secure"
        icon={<Lock className="h-5 w-5" aria-hidden="true" />}
        title={items.length > 0 ? 'Download your edited PDF first, then protect it' : 'Protect or unlock this PDF'}
        disabled={items.length > 0}
        items={[
          { label: 'Password protect…', icon: <Lock className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/protect-pdf/') },
          { label: 'Remove password…', icon: <LockOpen className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/unlock-pdf/') },
          { label: 'Quantum-safe encrypt…', icon: <ShieldCheck className="h-4 w-4" aria-hidden="true" />, onSelect: () => handOff('/post-quantum-encryption/') },
        ]}
      />
      <button
        type="button"
        onClick={() => setSearchOpen((o) => !o)}
        aria-pressed={searchOpen}
        className={toolBtn(searchOpen)}
        title="Find text in the document"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
        Search
      </button>
      {voice && voice.supported && (
        <button
          type="button"
          onClick={voice.onToggle}
          aria-pressed={voice.recording}
          className={`${toolBtn(voice.recording)} ${voice.busy ? 'disabled:text-slate-300' : ''}`}
          disabled={voice.busy}
          title={voice.recording ? 'Stop and run the command' : 'Say a command — click, speak, click again'}
        >
          <Mic className="h-5 w-5" aria-hidden="true" />
          Voice
        </button>
      )}

      {/* zoom */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(ZOOM_MIN, z - 0.25))}
          disabled={zoom <= ZOOM_MIN}
          title="Zoom out"
          aria-label="Zoom out"
          className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
        >
          <ZoomOut className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom(1)}
          title="Reset zoom (fit width)"
          className="min-w-12 rounded-lg px-1 py-2 text-center text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(ZOOM_MAX, z + 0.25))}
          disabled={zoom >= ZOOM_MAX}
          title="Zoom in"
          aria-label="Zoom in"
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
          aria-label="Previous page"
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
          aria-label="Next page"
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
