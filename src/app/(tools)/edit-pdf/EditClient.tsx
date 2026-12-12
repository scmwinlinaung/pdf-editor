'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { annotatePdf, type EditorItem } from '@/lib/tools/annotate';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PdfEditor } from '@/components/editor/PdfEditor';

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
        <div className="space-y-4">
          <PdfEditor
            file={files[0]}
            mode="edit"
            items={items}
            onChange={setItems}
            onDone={process}
            doneDisabled={items.length === 0}
            doneLabel="Done"
          />
          <p className="text-xs text-slate-400">
            {items.length === 0
              ? 'Add text or images, click Edit Text to fix existing text, then click Done to download.'
              : `${items.length} item${items.length > 1 ? 's' : ''} — click Done to download.`}
          </p>
        </div>
      )}
    />
  );
}
