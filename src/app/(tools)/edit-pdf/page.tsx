import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { EditClient } from './EditClient';

const tool = getTool('edit-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function EditPdfPage() {
  return (
    <ToolPageShell slug="edit-pdf">
      <EditClient />
    </ToolPageShell>
  );
}
