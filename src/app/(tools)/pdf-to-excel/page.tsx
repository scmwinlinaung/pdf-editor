import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { PdfToExcelClient } from './PdfToExcelClient';

const tool = getTool('pdf-to-excel');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function PdfToExcelPage() {
  return (
    <ToolPageShell slug="pdf-to-excel">
      <PdfToExcelClient />
    </ToolPageShell>
  );
}
