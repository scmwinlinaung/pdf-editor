import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { WatermarkClient } from './WatermarkClient';

const tool = getTool('watermark-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function WatermarkPdfPage() {
  return (
    <ToolPageShell slug="watermark-pdf">
      <WatermarkClient />
    </ToolPageShell>
  );
}
