'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { addPageNumbers, PAGE_NUMBER_PRESETS, type PageNumberPosition } from '@/lib/tools/pageNumbers';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Range, Select, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { ORGANIZE_TOOLS_UI, type OrganizeToolsUi } from '@/i18n/toolUi/organize';

const tool = getTool('page-numbers')!;

function getPositions(ui: OrganizeToolsUi): { value: PageNumberPosition; label: string }[] {
  return [
    { value: 'bottom-center', label: ui.pnPosBotCenter },
    { value: 'bottom-right', label: ui.pnPosBotRight },
    { value: 'bottom-left', label: ui.pnPosBotLeft },
    { value: 'top-center', label: ui.pnPosTopCenter },
    { value: 'top-right', label: ui.pnPosTopRight },
    { value: 'top-left', label: ui.pnPosTopLeft },
  ];
}

export function PageNumbersClient() {
  const { locale, fmt } = useLocale();
  const ui = ORGANIZE_TOOLS_UI[locale];
  const positions = getPositions(ui);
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
          <Label htmlFor="pn-format">{ui.pnFormatLabel}</Label>
          <Select id="pn-format" value={format} onChange={(e) => setFormat(e.target.value)} className="mt-1">
            {PAGE_NUMBER_PRESETS.map((p) => (
              <option key={p} value={p}>{p.replace('{n}', '1').replace('{N}', '10')}</option>
            ))}
            <option value="custom">{ui.pnCustomOption}</option>
          </Select>
          {!PAGE_NUMBER_PRESETS.includes(format) && (
            <TextInput
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              placeholder={ui.pnCustomPlaceholder}
              aria-label={ui.pnCustomAria}
              className="mt-2"
            />
          )}
          <p className="mt-1.5 text-xs text-slate-400">{ui.pnFormatHelp}</p>
        </div>
        <div>
          <Label htmlFor="pn-pos">{ui.pnPositionLabel}</Label>
          <Select id="pn-pos" value={position} onChange={(e) => setPosition(e.target.value as PageNumberPosition)} className="mt-1">
            {positions.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="pn-size">{fmt(ui.pnFontSizeLabel, { size: fontSize })}</Label>
          <Range id="pn-size" min={8} max={24} step={1} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="pn-margin">{fmt(ui.pnMarginLabel, { margin })}</Label>
          <Range id="pn-margin" min={10} max={72} step={2} value={margin} onChange={(e) => setMargin(Number(e.target.value))} className="mt-2" />
        </div>
        <div>
          <Label htmlFor="pn-startpage">{ui.pnStartPageLabel}</Label>
          <TextInput
            id="pn-startpage" type="number" min={1} value={startPage}
            onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="pn-startnum">{ui.pnStartNumberLabel}</Label>
          <TextInput
            id="pn-startnum" type="number" min={0} value={startNumber}
            onChange={(e) => setStartNumber(Math.max(0, Number(e.target.value) || 0))}
            className="mt-1"
          />
        </div>
      </div>
      <div>
        <Label htmlFor="pn-pages">{ui.pnPagesLabel}</Label>
        <TextInput id="pn-pages" value={pages} onChange={(e) => setPages(e.target.value)} placeholder={ui.pnPagesPlaceholder} inputMode="numeric" className="mt-1" />
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={addPageNumbers}
      options={{ format, position, margin, fontSize, startPage, startNumber, pages }}
      optionsForm={optionsForm}
      actionLabel={ui.pnAction}
    />
  );
}
