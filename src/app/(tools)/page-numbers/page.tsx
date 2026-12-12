import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { PageNumbersClient } from './PageNumbersClient';

const tool = getTool('page-numbers');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function PageNumbersPage() {
  return (
    <ToolPageShell slug="page-numbers">
      <PageNumbersClient />
    </ToolPageShell>
  );
}
