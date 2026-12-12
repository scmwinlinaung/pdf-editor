import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { OrganizeClient } from './OrganizeClient';

const tool = getTool('organize-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function OrganizePdfPage() {
  return (
    <ToolPageShell slug="organize-pdf">
      <OrganizeClient />
    </ToolPageShell>
  );
}
