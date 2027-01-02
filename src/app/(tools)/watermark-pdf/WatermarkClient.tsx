'use client';

import { useEffect, useMemo, useState } from 'react';
import { getTool } from '@/lib/tools';
import { calcWatermarkPosition, watermarkPdf, type WatermarkPosition } from '@/lib/tools/watermark';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PagePreview, type PagePreviewOverlayInfo } from '@/components/tools/PagePreview';
import { getPdfLib } from '@/lib/pdf/pdfLib';
import { getFontFor } from '@/lib/pdf/fonts';
import { parsePageRanges } from '@/lib/pdf/ranges';
import { Label, Range, Select, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { ORGANIZE_TOOLS_UI, type OrganizeToolsUi } from '@/i18n/toolUi/organize';

const tool = getTool('watermark-pdf')!;

function getPositions(ui: OrganizeToolsUi): { value: WatermarkPosition; label: string }[] {
  return [
    { value: 'center', label: ui.wmPosCenter },
    { value: 'top-left', label: ui.wmPosTopLeft },
    { value: 'top-center', label: ui.wmPosTopCenter },
    { value: 'top-right', label: ui.wmPosTopRight },
    { value: 'middle-left', label: ui.wmPosMidLeft },
    { value: 'middle-right', label: ui.wmPosMidRight },
    { value: 'bottom-left', label: ui.wmPosBotLeft },
    { value: 'bottom-center', label: ui.wmPosBotCenter },
    { value: 'bottom-right', label: ui.wmPosBotRight },
  ];
}

function getColors(ui: OrganizeToolsUi) {
  return [
    { value: '#dc2626', label: ui.wmColorRed, css: '#dc2626' },
    { value: '#64748b', label: ui.wmColorGrey, css: '#64748b' },
    { value: '#1d4ed8', label: ui.wmColorBlue, css: '#1d4ed8' },
    { value: '#111827', label: ui.wmColorBlack, css: '#111827' },
  ];
}

interface OverlayOptions {
  text: string;
  position: WatermarkPosition;
  angle: number;
  fontSize: number;
  opacity: number;
  color: string;
  pages: string;
}

/**
 * Live watermark drawn over the preview canvas. Uses the engine's own
 * placement function and font metrics (via a throwaway pdf-lib document), so
 * what you see is exactly what gets burned in.
 */
function WatermarkOverlay({ info, opts }: { info: PagePreviewOverlayInfo; opts: OverlayOptions }) {
  const { locale } = useLocale();
  const ui = ORGANIZE_TOOLS_UI[locale];
  const trimmed = opts.text.trim();
  const [metrics, setMetrics] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!trimmed) {
      setMetrics(null);
      return;
    }
    (async () => {
      try {
        const { PDFDocument } = await getPdfLib();
        const probe = await PDFDocument.create();
        const font = await getFontFor(probe, trimmed);
        if (!cancelled) {
          setMetrics({
            w: font.widthOfTextAtSize(trimmed, opts.fontSize),
            h: font.heightAtSize(opts.fontSize),
          });
        }
      } catch {
        if (!cancelled) setMetrics(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [trimmed, opts.fontSize]);

  const inRange = useMemo(() => {
    const { pages: list, error } = parsePageRanges(opts.pages || 'all', info.numPages);
    return error ? true : list.includes(info.pageIndex);
  }, [opts.pages, info.numPages, info.pageIndex]);

  if (!trimmed || !metrics) return null;
  const { x, y } = calcWatermarkPosition(opts.position, info.pageW, info.pageH, metrics.w, metrics.h);
  // drawText anchors at the BASELINE (bottom-left origin) — SVG's default
  // alphabetic baseline in top-left coords matches exactly. pdf-lib degrees()
  // is counter-clockwise; SVG rotate() is clockwise, hence the negation.
  const cx = x * info.scale;
  const cy = (info.pageH - y) * info.scale;
  return (
    <>
      <svg width={info.cssW} height={info.cssH} className="pointer-events-none absolute left-0 top-0" aria-hidden="true">
        <text
          x={cx}
          y={cy}
          transform={`rotate(${-opts.angle} ${cx} ${cy})`}
          fill={opts.color}
          fillOpacity={opts.opacity}
          fontSize={opts.fontSize * info.scale}
          fontFamily="Helvetica, Arial, sans-serif"
        >
          {trimmed}
        </text>
      </svg>
      <span
        className={`pointer-events-none absolute right-2 top-2 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
          inRange ? 'bg-brand-600 text-white' : 'bg-slate-900/70 text-white'
        }`}
        role="status"
      >
        {inRange ? ui.wmInRange : ui.wmOutRange}
      </span>
    </>
  );
}

export function WatermarkClient() {
  const { locale, fmt } = useLocale();
  const ui = ORGANIZE_TOOLS_UI[locale];
  const positions = getPositions(ui);
  const colors = getColors(ui);
  const [text, setText] = useState('CONFIDENTIAL');
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [angle, setAngle] = useState(45);
  const [fontSize, setFontSize] = useState(48);
  const [opacity, setOpacity] = useState(0.3);
  const [color, setColor] = useState('#dc2626');
  const [pages, setPages] = useState('');

  const optionsForm = ({ files }: { files: File[] }) => {
    const file = files[0];
    const overlayOpts: OverlayOptions = { text, position, angle, fontSize, opacity, color, pages };
    return (
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {file && (
            <PagePreview
              file={file}
              label={ui.wmPreviewLabel}
              renderOverlay={(info) => <WatermarkOverlay info={info} opts={overlayOpts} />}
            />
          )}
        </div>
        <div className="space-y-4">
          <div>
            <Label htmlFor="wm-text">{ui.wmTextLabel}</Label>
            <TextInput id="wm-text" value={text} onChange={(e) => setText(e.target.value)} placeholder={ui.wmTextPlaceholder} className="mt-1" />
          </div>
          <div>
            <Label htmlFor="wm-pos">{ui.wmPositionLabel}</Label>
            <Select id="wm-pos" value={position} onChange={(e) => setPosition(e.target.value as WatermarkPosition)} className="mt-1">
              {positions.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="wm-angle">{ui.wmRotationLabel}</Label>
            <Select id="wm-angle" value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="mt-1">
              <option value={0}>{ui.wmRotHorizontal}</option>
              <option value={45}>{ui.wmRotDiagonal}</option>
              <option value={90}>{ui.wmRotVertical}</option>
              <option value={30}>30°</option>
              <option value={60}>60°</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="wm-size">{fmt(ui.wmSizeLabel, { size: fontSize })}</Label>
            <Range id="wm-size" min={12} max={144} step={4} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="mt-2" />
          </div>
          <div>
            <Label htmlFor="wm-opacity">{fmt(ui.wmOpacityLabel, { pct: Math.round(opacity * 100) })}</Label>
            <Range id="wm-opacity" min={0.05} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="mt-2" />
          </div>
          <div>
            <Label>{ui.wmColorLabel}</Label>
            <div className="mt-1.5 flex gap-2" role="radiogroup" aria-label={ui.wmColorAria}>
              {colors.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setColor(c.value)}
                  aria-label={c.label}
                  aria-pressed={color === c.value}
                  className={`h-8 w-8 rounded-full ring-2 ring-offset-2 transition-all ${color === c.value ? 'ring-brand-600' : 'ring-transparent'}`}
                  style={{ backgroundColor: c.css }}
                />
              ))}
            </div>
          </div>
          <div>
            <Label htmlFor="wm-pages">{ui.wmPagesLabel}</Label>
            <TextInput id="wm-pages" value={pages} onChange={(e) => setPages(e.target.value)} placeholder={ui.wmPagesPlaceholder} inputMode="numeric" className="mt-1" />
          </div>
        </div>
      </div>
    );
  };

  return (
    <ToolWorkflow
      config={tool}
      run={watermarkPdf}
      options={{ text, position, angle, fontSize, opacity, color, pages }}
      optionsForm={optionsForm}
      actionLabel={ui.wmAction}
    />
  );
}
