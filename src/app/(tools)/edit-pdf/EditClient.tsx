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
      workspace={({ files, process, reset }) => (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-800">
          <div className="flex items-center justify-between gap-4 bg-slate-900 px-4 py-2">
            <span className="truncate text-sm text-slate-300">{files[0].name}</span>
            <button
              type="button"
              onClick={reset}
              className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              ✕ Exit
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <PdfEditor
              file={files[0]}
              mode="edit"
              items={items}
              onChange={setItems}
              onDone={process}
              doneDisabled={items.length === 0}
              doneLabel="Done"
            />
          </div>
        </div>
      )}
    />
  );
}
