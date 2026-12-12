import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { SplitClient } from './SplitClient';

const tool = getTool('split-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function SplitPdfPage() {
  return (
    <ToolPageShell slug="split-pdf">
      <SplitClient />
    </ToolPageShell>
  );
}
