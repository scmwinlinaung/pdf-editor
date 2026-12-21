import type { Metadata } from 'next';
import { getTool } from '@/lib/tools';
import { toolMetadata } from '@/lib/seo';
import { ToolPageShell } from '@/components/tools/ToolPageShell';
import { PostQuantumClient } from './PostQuantumClient';

const tool = getTool('post-quantum-encryption');

export function generateMetadata(): Metadata {
  return toolMetadata(tool!);
}

export default function PostQuantumEncryptionPage() {
  return (
    <ToolPageShell slug="post-quantum-encryption">
      <PostQuantumClient />
    </ToolPageShell>
  );
}
