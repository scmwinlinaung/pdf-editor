'use client';

import { useState } from 'react';
import { Wand2 } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { organizePdf, type OrganizedPage } from '@/lib/tools/organize';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { PageThumbnails } from '@/components/tools/PageThumbnails';
import { Button } from '@/components/ui';

const tool = getTool('organize-pdf')!;

export function OrganizeClient() {
  const [pages, setPages] = useState<OrganizedPage[]>([]);

  return (
    <ToolWorkflow
      config={tool}
      run={organizePdf}
      options={{ pages }}
      actionLabel="Apply changes"
      hideAction
      workspace={({ files, process }) => (
        <div className="space-y-5">
          <PageThumbnails file={files[0]} pages={pages} onChange={setPages} />
          <Button size="lg" onClick={process} disabled={pages.length === 0} className="w-full sm:w-auto">
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            Apply & download
          </Button>
        </div>
      )}
    />
  );
}
