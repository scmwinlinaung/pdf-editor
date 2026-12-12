'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { unlockPdf } from '@/lib/tools/unlock';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, TextInput } from '@/components/ui';

const tool = getTool('unlock-pdf')!;

export function UnlockClient() {
  const [password, setPassword] = useState('');

  const optionsForm = (
    <div>
      <Label htmlFor="pw">Current password</Label>
      <TextInput
        id="pw"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="The password you use to open this PDF"
        autoComplete="off"
        className="mt-1"
      />
      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        Used only inside your browser to decrypt the file — never sent anywhere.
      </p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={unlockPdf}
      options={{ password }}
      optionsForm={optionsForm}
      actionLabel="Unlock PDF"
      actionDisabled={password.length === 0}
    />
  );
}
