'use client';

import { useState } from 'react';
import { getTool } from '@/lib/tools';
import { protectPdf } from '@/lib/tools/protect';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Label, TextInput } from '@/components/ui';

const tool = getTool('protect-pdf')!;

function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  const label = score <= 2 ? 'Weak' : score === 3 ? 'Fair' : 'Strong';
  const color = score <= 2 ? 'bg-red-500' : score === 3 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
      <span className="flex h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
        <span className={`h-full rounded-full ${color}`} style={{ width: `${(score / 5) * 100}%` }} />
      </span>
      {label} password
    </p>
  );
}

export function ProtectClient() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(true);
  const [allowModifying, setAllowModifying] = useState(false);
  const [allowAnnotating, setAllowAnnotating] = useState(true);

  const mismatch = confirm.length > 0 && confirm !== password;

  const optionsForm = (
    <div className="space-y-4">
      <div>
        <Label htmlFor="pp">Password to open the document</Label>
        <TextInput
          id="pp"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 3 characters — AES-256 encryption"
          autoComplete="new-password"
          className="mt-1"
        />
        <PasswordStrength password={password} />
      </div>
      <div>
        <Label htmlFor="pp-confirm">Confirm password</Label>
        <TextInput
          id="pp-confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Type it again"
          autoComplete="new-password"
          aria-invalid={mismatch}
          className="mt-1"
        />
        {mismatch && <p className="mt-1.5 text-xs font-medium text-red-600">Passwords do not match</p>}
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">What may readers do without the owner password?</legend>
        {[
          { label: 'Print the document', checked: allowPrinting, set: setAllowPrinting },
          { label: 'Copy text and images', checked: allowCopying, set: setAllowCopying },
          { label: 'Modify content', checked: allowModifying, set: setAllowModifying },
          { label: 'Add comments and annotations', checked: allowAnnotating, set: setAllowAnnotating },
        ].map((p) => (
          <label key={p.label} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700 has-checked:border-brand-400 has-checked:bg-brand-50">
            <input type="checkbox" checked={p.checked} onChange={(e) => p.set(e.target.checked)} className="h-4 w-4 accent-brand-600" />
            {p.label}
          </label>
        ))}
      </fieldset>
    </div>
  );

  const blocked = password.length === 0 || mismatch;

  return (
    <ToolWorkflow
      config={tool}
      run={protectPdf}
      options={{ password, allowPrinting, allowCopying, allowModifying, allowAnnotating }}
      optionsForm={optionsForm}
      actionLabel="Protect PDF"
      actionDisabled={blocked}
      readyNote={
        blocked ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
            Set a password (and confirm it) to enable protection.
          </p>
        ) : undefined
      }
    />
  );
}
