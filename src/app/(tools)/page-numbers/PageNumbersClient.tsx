'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { addPageNumbers, PAGE_NUMBER_PRESETS, type PageNumberPosition } from '@/lib/tools/pageNumbers';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Range, Select, TextInput } from '@/components/ui';

const tool = getTool('page-numbers')!;

const POSITIONS: { value: PageNumberPosition; label: string }[] = [
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-center', label: 'Top center' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
];

export function PageNumbersClient() {
  const [format, setFormat] = useState(PAGE_NUMBER_PRESETS[1]);
  const [position, setPosition] = useState<PageNumberPosition>('bottom-center');
  const [margin, setMargin] = useState(28);
  const [fontSize, setFontSize] = useState(12);
  const [startPage, setStartPage] = useState(1);
  const [startNumber, setStartNumber] = useState(1);
  const [pages, setPages] = useState('');

  const optionsForm = (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="pn-format">Format</Label>
          <Select id="pn-format" value={format} onChange={(e) => setFormat(e.target.value)} className="mt-1">
            {PAGE_NUMBER_PRESETS.map((p) => (
              <option key={p} value={p}>{p.replace('{n}', '1').replace('{N}', '10')}</option>
            ))}
            <option value="custom">Custom…</option>
          </Select>
          {!PAGE_NUMBER_PRESETS.includes(format) && (
            <TextInput
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              placeholder="Custom format, e.g. ({n})"
              aria-label="Custom page number format"
              className="mt-2"
            />
          )}
          <p className="mt-1.5 text-xs text-slate-400">{'{n}'} = page number, {'{N}'} = total pages</p>
        </div>
        <div>
          <Label htmlFor="pn-pos">Position</Label>
          <Select id="pn-pos" value={position} onChange={(e) => setPosition(e.target.value as PageNumberPosition)} className="mt-1">
            {POSITIONS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="pn-size">Font size ({fontSize} pt)</Label>
          <Range id="pn-size" min={8} max={24} step={1} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="pn-margin">Margin ({margin} pt)</Label>
          <Range id="pn-margin" min={10} max={72} step={2} value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="pn-startpage">Start numbering from page</Label>
          <TextInput
            id="pn-startpage" type="number" min={1} value={startPage}
            onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="pn-startnum">First number shown</Label>
          <TextInput
            id="pn-startnum" type="number" min={0} value={startNumber}
            onChange={(e) => setStartNumber(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1"
          />
        </div>
      </div>
      <div>
        <Label htmlFor="pn-pages">Pages to number (empty = from start page)</Label>
        <TextInput id="pn-pages" value={pages} onChange={(e) => setPages(e.target.value)} placeholder="all pages, or e.g. 2-30" inputMode="numeric" className="mt-1" />
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={addPageNumbers}
      options={{ format, position, margin, fontSize, startPage, startNumber, pages }}
      optionsForm={optionsForm}
      actionLabel="Add Page Numbers"
    />
  );
}
