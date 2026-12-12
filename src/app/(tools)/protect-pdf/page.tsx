import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { ProtectClient } from './ProtectClient';

const tool = getTool('protect-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function ProtectPdfPage() {
  return (
    <ToolPageShell slug="protect-pdf">
      <ProtectClient />
    </ToolPageShell>
  );
}
