import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { MergeClient } from './MergeClient';

const tool = getTool('merge-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function MergePdfPage() {
  return (
    <ToolPageShell slug="merge-pdf">
      <MergeClient />
    </ToolPageShell>
  );
}
