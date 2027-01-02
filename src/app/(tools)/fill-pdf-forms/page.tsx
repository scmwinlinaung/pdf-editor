import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { FillFormsClient } from './FillFormsClient';

const tool = getTool('fill-pdf-forms');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function FillPdfFormsPage() {
  return (
    <ToolPageShell slug="fill-pdf-forms">
      <FillFormsClient />
    </ToolPageShell>
  );
}
