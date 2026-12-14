import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { PdfToWordClient } from './PdfToWordClient';

const tool = getTool('pdf-to-word');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function PdfToWordPage() {
  return (
    <ToolPageShell slug="pdf-to-word">
      <PdfToWordClient />
    </ToolPageShell>
  );
}
