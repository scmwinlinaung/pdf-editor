import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { SignClient } from './SignClient';

const tool = getTool('sign-pdf');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function SignPdfPage() {
  return (
    <ToolPageShell slug="sign-pdf">
      <SignClient />
    </ToolPageShell>
  );
}
