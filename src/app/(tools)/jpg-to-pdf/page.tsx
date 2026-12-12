import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { JpgToPdfClient } from './JpgToPdfClient';

const tool = getTool('jpg-to-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function JpgToPdfPage() {
  return (
    <ToolPageShell slug="jpg-to-pdf">
      <JpgToPdfClient />
    </ToolPageShell>
  );
}
