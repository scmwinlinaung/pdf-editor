'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { annotatePdf, type EditorItem } from '@/lib/tools/annotate';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PdfEditor } from '@/components/editor/PdfEditor';
import { Button } from '@/components/ui';

const tool = getTool('sign-pdf')!;

export function SignClient() {
  const [items, setItems] = useState<EditorItem[]>([]);

  return (
    <ToolWorkflow
      config={tool}
      run={annotatePdf}
      options={{ items, outputSuffix: 'signed' }}
      actionLabel="Sign PDF"
      hideAction
      workspace={({ files, process }) => (
        <div className="space-y-5">
          <PdfEditor file={files[0]} mode="sign" items={items} onChange={setItems} />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {items.length === 0
                ? 'Create a signature, then drag it into place.'
                : `${items.length} signature${items.length > 1 ? 's' : ''} placed.`}
            </p>
            <Button size="lg" onClick={process} disabled={items.length === 0}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download signed PDF
            </Button>
          </div>
        </div>
      )}
    />
  );
}
