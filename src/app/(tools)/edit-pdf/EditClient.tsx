'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { annotatePdf, type EditorItem } from '@/lib/tools/annotate';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PdfEditor } from '@/components/editor/PdfEditor';
import { Button } from '@/components/ui';

const tool = getTool('edit-pdf')!;

export function EditClient() {
  const [items, setItems] = useState<EditorItem[]>([]);

  return (
    <ToolWorkflow
      config={tool}
      run={annotatePdf}
      options={{ items, outputSuffix: 'edited' }}
      actionLabel="Save edits"
      hideAction
      workspace={({ files, process }) => (
        <div className="space-y-5">
          <PdfEditor file={files[0]} mode="edit" items={items} onChange={setItems} />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {items.length === 0
                ? 'Add text or images, then drag them into place.'
                : `${items.length} item${items.length > 1 ? 's' : ''} added.`}
            </p>
            <Button size="lg" onClick={process} disabled={items.length === 0}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download edited PDF
            </Button>
          </div>
        </div>
      )}
    />
  );
}
