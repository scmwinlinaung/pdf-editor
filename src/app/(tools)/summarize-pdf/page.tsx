import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { SummarizeClient } from './SummarizeClient';

const tool = getTool('summarize-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function SummarizePdfPage() {
  return (
    <ToolPageShell slug="summarize-pdf">
      <SummarizeClient />
    </ToolPageShell>
  );
}
