'use client';

import { getTool } from '@/lib/tools';
import { mergePdfs } from '@/lib/tools/merge';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';

const tool = getTool('merge-pdf')!;

export function MergeClient() {
  return (
    <ToolWorkflow config={tool} run={mergePdfs} options={{}} actionLabel="Merge PDF" zipName="merged.pdf" />
  );
}
