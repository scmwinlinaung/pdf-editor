'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { watermarkPdf, type WatermarkPosition } from '@/lib/tools/watermark';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Range, Select, TextInput } from '@/components/ui';

const tool = getTool('watermark-pdf')!;

const POSITIONS: { value: WatermarkPosition; label: string }[] = [
  { value: 'center', label: 'Center (classic diagonal stamp)' },
  { value: 'top-left', label: 'Top left' },
  { value: 'top-center', label: 'Top center' },
  { value: 'top-right', label: 'Top right' },
  { value: 'middle-left', label: 'Middle left' },
  { value: 'middle-right', label: 'Middle right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
];

const COLORS = [
  { value: '#dc2626', label: 'Red', css: '#dc2626' },
  { value: '#64748b', label: 'Grey', css: '#64748b' },
  { value: '#1d4ed8', label: 'Blue', css: '#1d4ed8' },
  { value: '#111827', label: 'Black', css: '#111827' },
];

export function WatermarkClient() {
  const [text, setText] = useState('CONFIDENTIAL');
  const [position, setPosition] = useState<WatermarkPosition>('center');
  const [angle, setAngle] = useState(45);
  const [fontSize, setFontSize] = useState(48);
  const [opacity, setOpacity] = useState(0.3);
  const [color, setColor] = useState('#dc2626');
  const [pages, setPages] = useState('');

  const optionsForm = (
    <div className="space-y-4">
      <div>
        <Label htmlFor="wm-text">Watermark text</Label>
        <TextInput id="wm-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="DRAFT, CONFIDENTIAL, your company…" className="mt-1" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="wm-pos">Position</Label>
          <Select id="wm-pos" value={position} onChange={(e) => setPosition(e.target.value as WatermarkPosition)} className="mt-1">
            {POSITIONS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="wm-angle">Rotation</Label>
          <Select id="wm-angle" value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="mt-1">
            <option value={0}>Horizontal</option>
            <option value={45}>Diagonal (45°)</option>
            <option value={90}>Vertical (90°)</option>
            <option value={30}>30°</option>
            <option value={60}>60°</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="wm-size">Text size ({fontSize} pt)</Label>
          <Range id="wm-size" min={12} max={144} step={4} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="wm-opacity">Opacity ({Math.round(opacity * 100)}%)</Label>
          <Range id="wm-opacity" min={0.05} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="mt-2" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Color</Label>
          <div className="mt-1.5 flex gap-2" role="radiogroup" aria-label="Watermark color">
            {COLORS.map((c) => (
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
          <Label htmlFor="wm-pages">Pages (empty = all)</Label>
          <TextInput id="wm-pages" value={pages} onChange={(e) => setPages(e.target.value)} placeholder="all pages, or e.g. 2-8" inputMode="numeric" className="mt-1" />
        </div>
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={watermarkPdf}
      options={{ text, position, angle, fontSize, opacity, color, pages }}
      optionsForm={optionsForm}
      actionLabel="Add Watermark"
    />
  );
}
