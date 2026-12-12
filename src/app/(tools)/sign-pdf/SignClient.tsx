'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { annotatePdf, type EditorItem } from '@/lib/tools/annotate';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PdfEditor } from '@/components/editor/PdfEditor';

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
        <div className="space-y-4">
          <PdfEditor
            file={files[0]}
            mode="sign"
            items={items}
            onChange={setItems}
            onDone={process}
            doneDisabled={items.length === 0}
            doneLabel="Done"
          />
          <p className="text-xs text-slate-400">
            {items.length === 0
              ? 'Click Sign, draw or type your signature, then tap the page to place it.'
              : `${items.length} signature${items.length > 1 ? 's' : ''} placed — click Done to download.`}
          </p>
        </div>
      )}
    />
  );
}
