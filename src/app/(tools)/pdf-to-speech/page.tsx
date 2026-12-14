import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { PdfToSpeechClient } from './PdfToSpeechClient';

const tool = getTool('pdf-to-speech');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function PdfToSpeechPage() {
  return (
    <ToolPageShell slug="pdf-to-speech">
      <PdfToSpeechClient />
    </ToolPageShell>
  );
}
