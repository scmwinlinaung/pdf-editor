import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { SpeechToPdfClient } from './SpeechToPdfClient';

const tool = getTool('speech-to-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function SpeechToPdfPage() {
  return (
    <ToolPageShell slug="speech-to-pdf">
      <SpeechToPdfClient />
    </ToolPageShell>
  );
}
