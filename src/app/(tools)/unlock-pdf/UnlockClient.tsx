'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { getTool } from '@/lib/tools';
import { unlockPdf } from '@/lib/tools/unlock';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { SECURITY_TOOLS_UI } from '@/i18n/toolUi/security';

const tool = getTool('unlock-pdf')!;

export function UnlockClient() {
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const [password, setPassword] = useState('');

  const optionsForm = (
    <div>
      <Label htmlFor="pw">{ui.unlockPwLabel}</Label>
      <TextInput
        id="pw"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={ui.unlockPwPlaceholder}
        autoComplete="off"
        className="mt-1"
      />
      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        {ui.unlockPrivacyNote}
      </p>
    </div>
  );

  return (
    <ToolWorkflow
      config={tool}
      run={unlockPdf}
      options={{ password }}
      optionsForm={optionsForm}
      actionLabel={ui.unlockAction}
      actionDisabled={password.length === 0}
    />
  );
}
