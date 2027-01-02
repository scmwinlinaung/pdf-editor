'use client';

import { getTool } from '@/lib/tools';
import { mergePdfs } from '@/lib/tools/merge';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { useLocale } from '@/i18n/LocaleProvider';
import { ORGANIZE_TOOLS_UI } from '@/i18n/toolUi/organize';

const tool = getTool('merge-pdf')!;

export function MergeClient() {
  const { locale } = useLocale();
  const ui = ORGANIZE_TOOLS_UI[locale];
  return (
    <ToolWorkflow config={tool} run={mergePdfs} options={{}} actionLabel={ui.mergeAction} zipName="merged.pdf" />
  );
}
