import * as react from 'react';
import { ReactNode, RefObject } from 'react';
import { b as NoteNotebook, c as NotePage, e as NoteStore, f as NoteStroke, S as ShapeKind, g as NoteTextItem, d as NoteShapeItem } from './store-BY7mkCgr.js';
import { U as UnderlayDoc } from './underlayDoc-DyxS7JVN.js';
import { N as NoteTool, a as InkStyle, e as RulerState, E as EraseUpdate } from './ruler-CMTzAwIU.js';

interface UseNoteDoc {
    ready: boolean;
    notebook: NoteNotebook | null;
    pages: NotePage[];
    pageIndex: number;
    activePage: NotePage | null;
    canUndo: boolean;
    canRedo: boolean;
    setPageIndex(i: number): void;
    mutatePage(pageId: string, fn: (draft: NotePage) => NotePage, opts?: {
        undo?: 'snapshot' | 'none';
    }): void;
    undo(): void;
    redo(): void;
    addPage(): Promise<void>;
    duplicatePage(pageId: string): Promise<void>;
    removePage(pageId: string): Promise<void>;
    rename(name: string): Promise<void>;
    /** register a finished recording on the notebook */
    attachAudio(assetId: string): Promise<void>;
    flush(): Promise<void>;
}
declare function useNoteDoc(notebookId: string | null, enabled: boolean, store?: NoteStore): UseNoteDoc;

interface NoteEditorProps {
    /** document owner — the host calls useNoteDoc() so app features share state */
    doc: UseNoteDoc;
    onClose(): void;
    /** imported-PDF underlay document (pdfjs on web; structural type) */
    underlayDoc?: UnderlayDoc | null;
    /** stroke clock — recording-relative while the host records, else wall time */
    clock?: () => number;
    /** applied before a committed stroke is stored (e.g. link recording id) */
    decorateStroke?(stroke: NoteStroke): NoteStroke;
    /** stroke selected via tap — hosts do tap-to-seek here */
    onStrokeSelect?(stroke: NoteStroke | null): void;
    /** top bar right side: search button, export menu (host-rendered) */
    topBarExtras?: ReactNode;
    /** overlay in the stage column (e.g. an OCR search panel) */
    stageOverlay?: ReactNode;
    /** rendered below the stage (e.g. an audio bar) */
    bottomBar?: ReactNode;
}
declare function NoteEditor({ doc, onClose, underlayDoc, clock, decorateStroke, onStrokeSelect, topBarExtras, stageOverlay, bottomBar, }: NoteEditorProps): react.JSX.Element;

interface CanvasStageProps {
    page: NotePage;
    tool: NoteTool;
    style: InkStyle;
    palmRejection: 'auto' | 'off';
    zoom: number;
    /** ruled writing lines on plain pages (notebook-level setting) */
    ruled: boolean;
    /** structural pdfjs document (or a native host's equivalent) — underlay pages */
    underlayDoc: UnderlayDoc | null;
    shapeKind: ShapeKind;
    /** drawing straightedge — null when hidden */
    ruler: RulerState | null;
    onRulerChange(ruler: RulerState | null): void;
    /** stroke clock — recording-relative while recording, else wall time */
    clock?: () => number;
    onCommitStroke(stroke: NoteStroke): void;
    onEraseStart(): void;
    onErase(update: EraseUpdate): void;
    onSelect(strokeId: string | null): void;
    onCommitText(item: NoteTextItem): void;
    onUpdateText(id: string, text: string): void;
    onDeleteText(id: string): void;
    onCommitShape(shape: NoteShapeItem): void;
}
declare function CanvasStage(props: CanvasStageProps): react.JSX.Element;

interface ToolDockProps {
    tool: NoteTool;
    style: InkStyle;
    shapeKind: ShapeKind;
    palmRejection: 'auto' | 'off';
    /** drawing straightedge visible */
    rulerOn: boolean;
    hasSelection: boolean;
    onToolChange(tool: NoteTool): void;
    onStyleChange(style: InkStyle): void;
    onShapeKindChange(kind: ShapeKind): void;
    onPalmChange(mode: 'auto' | 'off'): void;
    onRulerToggle(on: boolean): void;
    onHide(): void;
    onDeleteSelection(): void;
}
declare function ToolDock(props: ToolDockProps): react.JSX.Element;

interface PageRailProps {
    pages: NotePage[];
    pageIndex: number;
    onSelect(i: number): void;
    onAdd(): void;
    onDuplicate(pageId: string): void;
    onDelete(pageId: string): void;
    /** async thumbnail (PDF-backed pages); null → falls back to stroke raster */
    renderThumb?(page: NotePage): Promise<string | null>;
}
declare function PageRail(props: PageRailProps): react.JSX.Element;

interface RulerOverlayProps {
    ruler: RulerState;
    cssW: number;
    cssH: number;
    /** page viewport rect in screen coords — the rotate pivot reads it */
    rectRef: RefObject<DOMRect | null>;
    /** cached css/dpr transform */
    transformRef: RefObject<{
        cssW: number;
        cssH: number;
        dpr: number;
    }>;
    onRulerChange(ruler: RulerState | null): void;
}
declare function RulerOverlay({ ruler, cssW, cssH, rectRef, transformRef, onRulerChange }: RulerOverlayProps): react.JSX.Element;

export { CanvasStage, type CanvasStageProps, NoteEditor, type NoteEditorProps, PageRail, type PageRailProps, RulerOverlay, type RulerOverlayProps, ToolDock, type ToolDockProps, type UseNoteDoc, useNoteDoc };
