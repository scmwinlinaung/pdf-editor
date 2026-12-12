import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { PdfToJpgClient } from './PdfToJpgClient';

const tool = getTool('pdf-to-jpg');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function PdfToJpgPage() {
  return (
    <ToolPageShell slug="pdf-to-jpg">
      <PdfToJpgClient />
    </ToolPageShell>
  );
}
