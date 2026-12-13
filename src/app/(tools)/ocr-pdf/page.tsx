import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { OcrPdfClient } from './OcrPdfClient';

const tool = getTool('ocr-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function OcrPdfPage() {
  return (
    <ToolPageShell slug="ocr-pdf">
      <OcrPdfClient />
    </ToolPageShell>
  );
}
