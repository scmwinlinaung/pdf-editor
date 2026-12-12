'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { pdfToImages } from '@/lib/tools/pdfToJpg';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, Radio, Select } from '@/components/ui';

const tool = getTool('pdf-to-jpg')!;

export function PdfToJpgClient() {
  const [format, setFormat] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [dpi, setDpi] = useState<150>(150);

  const optionsForm = (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Image format</legend>
        <Radio label="JPG" description="Smaller files — great for photos and sharing" checked={format === 'image/jpeg'} onChange={() => setFormat('image/jpeg')} />
        <Radio label="PNG" description="Lossless — sharpest for text-heavy pages" checked={format === 'image/png'} onChange={() => setFormat('image/png')} />
      </fieldset>
      <div>
        <Label htmlFor="dpi">Resolution</Label>
        <Select id="dpi" value={dpi} onChange={(e) => setDpi(Number(e.target.value) as 150)} className="mt-1">
          <option value={72}>72 DPI — screen</option>
          <option value={150}>150 DPI — recommended</option>
          <option value={300}>300 DPI — print quality</option>
        </Select>
      </div>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={pdfToImages}
      options={{ format, dpi, quality: 0.9 }}
      optionsForm={optionsForm}
      actionLabel="Convert to Images"
      zipName="pdf-images.zip"
    />
  );
}
