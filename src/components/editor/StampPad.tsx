'use client';

import { useEffect, useState } from 'react';

import { Button, Range, TextInput } from '@/components/ui';
import { stampLayout, STAMP_BORDER_W, STAMP_DOUBLE_INSET, STAMP_LINE_HEIGHT, STAMP_PAD_X } from '@/lib/tools/annotate';
import type { StampBorder } from '@/lib/tools/annotate';
import { getStampFontFor } from '@/lib/pdf/fonts';
import { useLocale } from '@/i18n/LocaleProvider';
import { EDITOR_TOOLS_UI } from '@/i18n/toolUi/editor';

/** Everything needed to rebuild a stamp — geometry (where/size) is chosen at
 * placement time, appearance is what gets saved. */
export interface StampDraft {
  text: string;
  color: string;
  rotDeg: number;
  opacity: number;
  border: StampBorder;
}

const STORAGE_KEY = 'pdfeditor-stamps';
const STAMPS_MAX = 8;

/** Most-recent-first, capped — duplicates collapse to their newest entry. */
export function loadSavedStamps(): StampDraft[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? (arr as StampDraft[]).slice(0, STAMPS_MAX) : [];
  } catch {
    return [];
  }
}

export function rememberStamp(draft: StampDraft): void {
  try {
    const next = [draft, ...loadSavedStamps().filter((s) => s.text !== draft.text)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, STAMPS_MAX)));
  } catch {
    // storage unavailable (private mode) — stamps just aren't remembered
  }
}

const STAMP_PRESETS = ['APPROVED', 'DRAFT', 'PAID', 'URGENT', 'REVIEWED', 'COPY', 'VOID', 'CONFIDENTIAL'];
const STAMP_COLORS = ['#dc2626', '#b91c1c', '#1d4ed8', '#059669', '#111827', '#475569'];
const ANGLES = [-45, -15, 0, 15, 45];
const PREVIEW_W = 320;
const DEFAULT_FS = 0.07; // fraction of page width, same as placement
const PREFIT_MIN = 0.2;
const PREFIT_MAX = 0.85;

/** Draw-or-type equivalent for rubber stamps: text, styling, live preview
 * built with the SAME stampLayout the burn uses, so what you see is what
 * exports. Returns a StampDraft; PdfEditor prefits the box and starts the
 * tap-to-place flow. */
export function StampPad({ onInsert, onClose }: { onInsert: (draft: StampDraft) => void; onClose: () => void }) {
  const { locale, fmt } = useLocale();
  const ui = EDITOR_TOOLS_UI[locale];
  const borders: Array<{ value: StampBorder; label: string }> = [
    { value: 'none', label: ui.borderNone },
    { value: 'single', label: ui.borderSingle },
    { value: 'double', label: ui.borderDouble },
  ];
  const [text, setText] = useState('');
  const [color, setColor] = useState(STAMP_COLORS[0]);
  const [rotDeg, setRotDeg] = useState(0);
  const [opacity, setOpacity] = useState(0.85);
  const [border, setBorder] = useState<StampBorder>('single');
  const [saved, setSaved] = useState<StampDraft[]>([]);
  // real Helvetica-Bold metrics (cached probe doc) — keeps preview wrap and
  // height identical to the burn
  const [font, setFont] = useState<{ widthOfTextAtSize(s: string, size: number): number } | null>(null);

  useEffect(() => setSaved(loadSavedStamps()), []);
  useEffect(() => {
    let on = true;
    getStampFontFor('A')
      .then((f) => {
        if (on) setFont(f);
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const clean = text.trim().toUpperCase().slice(0, 24);
  // prefit the box the way placement will — natural text width + padding
  const natural =
    font && clean
      ? Math.max(...clean.split('\n').map((l) => font.widthOfTextAtSize(l, DEFAULT_FS * 1000))) / 1000 +
        2 * STAMP_PAD_X * DEFAULT_FS
      : 0;
  const prefit = Math.min(Math.max(natural, PREFIT_MIN), PREFIT_MAX);
  const layout = font && clean ? stampLayout({ text: clean, wFrac: prefit, fontSizeFrac: DEFAULT_FS }, font, 3 / 4) : null;
  const bw = Math.max(DEFAULT_FS * PREVIEW_W * STAMP_BORDER_W, 0.75);

  function applySaved(s: StampDraft) {
    setText(s.text);
    setColor(s.color);
    setRotDeg(s.rotDeg);
    setOpacity(s.opacity);
    setBorder(s.border);
  }

  function insert() {
    if (!clean) return;
    const draft: StampDraft = { text: clean, color, rotDeg, opacity, border };
    rememberStamp(draft);
    setSaved(loadSavedStamps());
    onInsert(draft);
  }

  // z-60: a focused modal must paint over the consent banner (z-50) — its
  // footer would otherwise be unclickable behind the banner
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={ui.stampDialogAria} className="relative max-h-[92vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex flex-wrap gap-2" role="group" aria-label={ui.stampPresetsAria}>
          {STAMP_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setText(p)}
              className="rounded-lg px-2.5 py-1 text-xs font-bold tracking-wide ring-1 ring-inset ring-slate-300 transition-colors hover:bg-slate-50"
              style={{ color: color }}
            >
              {p}
            </button>
          ))}
        </div>

        <TextInput
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={ui.stampCustomPlaceholder}
          aria-label={ui.stampTextAria}
          maxLength={24}
          autoFocus
          className="mt-3 uppercase"
        />

        {saved.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500">{ui.stampSavedLabel}</span>
            {saved.map((s) => (
              <button
                key={s.text}
                type="button"
                aria-label={`${ui.useSavedStampAriaPrefix} ${s.text}`}
                onClick={() => applySaved(s)}
                className="rounded-lg px-2 py-1 text-xs font-bold ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                style={{ color: s.color, transform: `rotate(${s.rotDeg}deg)` }}
              >
                {s.text}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-slate-500">{ui.colorLabel}</p>
            <div className="mt-1.5 flex gap-2">
              {STAMP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`${ui.stampColorAriaPrefix} ${c}`}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full ring-2 ring-offset-2 transition-all ${color === c ? 'ring-brand-600' : 'ring-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">{ui.stampBorderLabel}</p>
            <div className="mt-1.5 flex gap-2">
              {borders.map((b) => (
                <button
                  key={b.value}
                  type="button"
                  aria-pressed={border === b.value}
                  onClick={() => setBorder(b.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition-colors ${
                    border === b.value ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-slate-500">{fmt(ui.stampRotationLabel, { deg: rotDeg })}</p>
            <Range min={-45} max={45} step={5} value={rotDeg} onChange={(e) => setRotDeg(Number(e.target.value))} aria-label={ui.stampRotationAria} className="mt-1.5" />
            <div className="mt-1 flex gap-1.5">
              {ANGLES.map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-label={`${ui.rotateDegAriaPrefix} ${a} ${ui.rotateDegAriaSuffix}`}
                  aria-pressed={rotDeg === a}
                  onClick={() => setRotDeg(a)}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors ${
                    rotDeg === a ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-500 ring-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {a}°
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs font-medium text-slate-500">{fmt(ui.stampOpacityLabel, { pct: Math.round(opacity * 100) })}</p>
            <Range min={0.3} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} aria-label={ui.stampOpacityAria} className="mt-1.5" />
          </div>
        </div>

        {/* live preview on a 3:4 page — same rotate/pivot/centering as the burn */}
        <div
          className="mt-4 flex items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white"
          style={{ aspectRatio: '3 / 4' }}
          aria-hidden="true"
        >
          {layout ? (
            <div
              style={{
                position: 'relative',
                marginTop: '18%',
                width: prefit * PREVIEW_W,
                height: layout.boxHW * PREVIEW_W,
                transform: `rotate(${rotDeg}deg)`,
                transformOrigin: 'left bottom',
                opacity,
                color,
                border: border === 'none' ? undefined : `${bw}px solid ${color}`,
                fontSize: DEFAULT_FS * PREVIEW_W,
                fontWeight: 700,
                lineHeight: STAMP_LINE_HEIGHT,
              }}
            >
              <span className="flex h-full w-full flex-col items-center justify-center overflow-hidden whitespace-pre">
                {layout.lines.map((l, i) => (
                  <span key={i}>{l}</span>
                ))}
              </span>
              {border === 'double' && (
                <span
                  className="pointer-events-none absolute"
                  style={{
                    inset: DEFAULT_FS * PREVIEW_W * STAMP_DOUBLE_INSET,
                    border: `${Math.max(bw * 0.6, 0.5)}px solid ${color}`,
                  }}
                />
              )}
            </div>
          ) : (
            <span className="text-sm text-slate-300">{ui.previewPlaceholder}</span>
          )}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {ui.cancelBtn}
          </Button>
          <Button onClick={insert} disabled={!clean}>
            {ui.stampInsertBtn}
          </Button>
        </div>
      </div>
    </div>
  );
}
