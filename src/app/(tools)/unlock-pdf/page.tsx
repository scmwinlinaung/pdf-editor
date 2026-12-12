import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { UnlockClient } from './UnlockClient';

const tool = getTool('unlock-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function UnlockPdfPage() {
  return (
    <ToolPageShell slug="unlock-pdf">
      <UnlockClient />
    </ToolPageShell>
  );
}
