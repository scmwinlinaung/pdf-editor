import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { CompressClient } from './CompressClient';

const tool = getTool('compress-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function CompressPdfPage() {
  return (
    <ToolPageShell slug="compress-pdf">
      <CompressClient />
    </ToolPageShell>
  );
}
