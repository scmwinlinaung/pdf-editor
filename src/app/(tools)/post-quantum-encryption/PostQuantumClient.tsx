'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  KeyRound,
  Lock,
  Plus,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react';
import { getTool } from '@/lib/tools';
import { decryptPqc, encryptPqc, inspectEnvelope, type InspectedEnvelope } from '@/lib/tools/postQuantum';
import {
  addKey,
  exportKeyFile,
  generateAndStoreKey,
  isValidSecretHex,
  listKeys,
  removeKey,
  seedOf,
  type PqcKeyEntry,
} from '@/lib/pqcKeyring';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Button, Label, TextInput } from '@/components/ui';

const tool = getTool('post-quantum-encryption')!;
// Narrow the shared registry config per mode so the dropzone filters correctly.
const encryptConfig = { ...tool, accept: 'application/pdf', extensions: ['.pdf'] };
const decryptConfig = { ...tool, accept: '.pqc', extensions: ['.pqc'] };

export function PostQuantumClient() {
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="tablist" aria-label="Encrypt or decrypt">
        {(
          [
            ['encrypt', 'Encrypt', ShieldCheck],
            ['decrypt', 'Decrypt', Lock],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium ${
              mode === value ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      {mode === 'encrypt' ? <EncryptView /> : <DecryptView />}
    </div>
  );
}

/* ------------------------------ Encrypt ------------------------------ */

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

function EncryptView() {
  const [method, setMethod] = useState<'password' | 'keys'>('password');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checkedFps, setCheckedFps] = useState<Set<string>>(new Set());
  const [keysVersion, setKeysVersion] = useState(0);
  const keys = useMemo(() => listKeys(), [keysVersion]);

  const pwValid = password.length >= 8;
  const mismatch = confirm.length > 0 && confirm !== password;
  const chosenKeys = keys.filter((k) => checkedFps.has(k.fp));
  const hasRecipient = (pwValid && !mismatch) || chosenKeys.length > 0;

  const toggleKey = (fp: string) =>
    setCheckedFps((prev) => {
      const next = new Set(prev);
      if (next.has(fp)) next.delete(fp);
      else next.add(fp);
      return next;
    });

  const options = {
    password: pwValid && !mismatch ? password : undefined,
    keySeeds: chosenKeys.map(seedOf),
  };

  const optionsForm = (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-sm">
        {(
          [
            ['password', 'Password', Lock],
            ['keys', 'Quantum keys', KeyRound],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            onClick={() => setMethod(value)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium ${
              method === value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {method === 'password' ? (
        <div className="space-y-4">
          <div>
            <Label htmlFor="pqc-pw">Password to unlock the file</Label>
            <TextInput
              id="pqc-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              className="mt-1"
            />
            <PasswordStrength password={password} />
          </div>
          <div>
            <Label htmlFor="pqc-pw-confirm">Confirm password</Label>
            <TextInput
              id="pqc-pw-confirm"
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
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Used only inside your browser to derive the key — never sent anywhere.
          </p>
        </div>
      ) : (
        <KeysPanel
          keys={keys}
          checkedFps={checkedFps}
          onToggle={toggleKey}
          onKeysChanged={() => setKeysVersion((v) => v + 1)}
          onKeyAdded={(fp) => setCheckedFps((prev) => new Set(prev).add(fp))}
        />
      )}

      {hasRecipient && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <span className="font-medium text-slate-600">Unlockable with:</span>
          {pwValid && !mismatch && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5">password</span>
          )}
          {chosenKeys.map((k) => (
            <span key={k.fp} className="rounded-full bg-slate-100 px-2 py-0.5">
              key &ldquo;{k.label}&rdquo; ({k.fp.slice(0, 8)}&hellip;)
            </span>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <ToolWorkflow
      config={encryptConfig}
      run={encryptPqc}
      options={options}
      optionsForm={optionsForm}
      actionLabel="Encrypt"
      actionDisabled={!hasRecipient}
      readyNote={
        !hasRecipient ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
            {method === 'password'
              ? 'Set a password (and confirm it) to enable encryption — or add a quantum key under the Quantum keys tab.'
              : 'Generate a key pair or import one, or switch to the Password tab.'}
          </p>
        ) : undefined
      }
    />
  );
}

/* --------------------------- Key management --------------------------- */

function KeysPanel({
  keys,
  checkedFps,
  onToggle,
  onKeysChanged,
  onKeyAdded,
}: {
  keys: PqcKeyEntry[];
  checkedFps: Set<string>;
  onToggle: (fp: string) => void;
  onKeysChanged: () => void;
  onKeyAdded: (fp: string) => void;
}) {
  const [stage, setStage] = useState<'idle' | 'label' | 'reveal'>('idle');
  const [label, setLabel] = useState('');
  const [newKey, setNewKey] = useState<PqcKeyEntry | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importHex, setImportHex] = useState('');
  const [importLabel, setImportLabel] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const generate = () => {
    try {
      const entry = generateAndStoreKey(label);
      onKeysChanged();
      onKeyAdded(entry.fp);
      setNewKey(entry);
      setStage('reveal');
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'Could not generate the key');
    }
  };

  const doImport = (hex: string) => {
    const res = addKey(importLabel || 'Imported key', hex);
    if (res.error) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    setImportHex('');
    setImportLabel('');
    setImportOpen(false);
    if (res.entry) {
      onKeysChanged();
      onKeyAdded(res.entry.fp);
    }
  };

  return (
    <div className="space-y-3">
      {keys.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">Your keys (stored in this browser only)</legend>
          {keys.map((k) => (
            <label
              key={k.id}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm has-checked:border-brand-400 has-checked:bg-brand-50 ${
                checkedFps.has(k.fp) ? 'border-brand-400 bg-brand-50' : 'border-slate-200 text-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={checkedFps.has(k.fp)}
                onChange={() => onToggle(k.fp)}
                className="h-4 w-4 accent-brand-600"
              />
              <span className="flex-1">
                <span className="font-medium">{k.label}</span>{' '}
                <span className="font-mono text-xs text-slate-400">{k.fp.slice(0, 8)}&hellip;</span>
                <span className="block text-xs text-slate-400">saved {new Date(k.createdAt).toLocaleDateString()}</span>
              </span>
              <button
                type="button"
                aria-label={`Export key ${k.label}`}
                title="Save key file (.pqkey)"
                onClick={(e) => {
                  e.preventDefault();
                  exportKeyFile(k);
                }}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Forget key ${k.label}`}
                title="Forget this key"
                onClick={(e) => {
                  e.preventDefault();
                  removeKey(k.id);
                  onKeysChanged();
                }}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </label>
          ))}
        </fieldset>
      )}

      {stage === 'reveal' && newKey ? (
        <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4" data-testid="key-reveal">
          <p className="flex items-center gap-1.5 text-sm font-medium text-amber-800">
            <TriangleAlert className="h-4 w-4" aria-hidden="true" />
            Save this secret now — it is shown only once.
          </p>
          <code className="block max-h-24 overflow-y-auto break-all rounded-lg bg-white p-3 font-mono text-xs text-slate-800 select-all">
            {newKey.sk}
          </code>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={newKey.sk} />
            <Button variant="secondary" onClick={() => exportKeyFile(newKey)}>
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Save key file (.pqkey)
            </Button>
            <Button variant="secondary" onClick={() => { setStage('idle'); setNewKey(null); setLabel(''); }}>
              Done — key &ldquo;{newKey.label}&rdquo; is saved and selected
            </Button>
          </div>
        </div>
      ) : stage === 'label' ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-4" data-testid="key-generate">
          <Label htmlFor="pqc-key-label">Name this key (e.g. Laptop)</Label>
          <TextInput
            id="pqc-key-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Laptop"
            className="mt-1"
          />
          <div className="flex gap-2">
            <Button onClick={generate}>
              Generate key pair
            </Button>
            <Button variant="secondary" onClick={() => { setStage('idle'); setLabel(''); }}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => { setStage('label'); setImportError(null); }}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Generate key pair
          </Button>
          <Button variant="secondary" onClick={() => { setImportOpen((o) => !o); setImportError(null); }}>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Import key
          </Button>
        </div>
      )}

      {importOpen && stage !== 'reveal' && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-4" data-testid="key-import">
          <Label htmlFor="pqc-key-import">Paste the 64-character secret key</Label>
          <textarea
            id="pqc-key-import"
            value={importHex}
            onChange={(e) => setImportHex(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none"
            placeholder="64 hex characters"
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer text-xs font-medium text-brand-700 underline">
              or choose a .pqkey file
              <input
                type="file"
                accept=".pqkey,.txt"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) doImport((await f.text()).trim());
                  e.target.value = '';
                }}
              />
            </label>
            <TextInput
              value={importLabel}
              onChange={(e) => setImportLabel(e.target.value)}
              placeholder="Name (optional)"
              className="h-8 w-40 py-1 text-xs"
              aria-label="Key name"
            />
            <Button
             
              onClick={() => doImport(importHex)}
              disabled={!isValidSecretHex(importHex)}
            >
              Add key
            </Button>
          </div>
        </div>
      )}

      {importError && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-red-600" role="alert">
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          {importError}
        </p>
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
     
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // clipboard blocked (permissions) — user can select the text instead
        }
      }}
    >
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}

/* ------------------------------ Decrypt ------------------------------ */

interface DecryptAssessment {
  inspect: InspectedEnvelope | null;
  inspectError: string | null;
  matchedKey: PqcKeyEntry | null;
}

function DecryptView() {
  const [password, setPassword] = useState('');
  const [keysVersion, setKeysVersion] = useState(0);
  const [assessment, setAssessment] = useState<DecryptAssessment>({
    inspect: null,
    inspectError: null,
    matchedKey: null,
  });
  const keys = useMemo(() => listKeys(), [keysVersion]);

  const options = {
    password: assessment.matchedKey ? undefined : password,
    keys: keys.map(seedOf),
  };

  const optionsForm = (state: { files: File[] }) => (
    <DecryptOptions
      file={state.files[0]}
      assessment={assessment}
      keys={keys}
      password={password}
      onPassword={setPassword}
      onAssessment={setAssessment}
      onKeysChanged={() => setKeysVersion((v) => v + 1)}
    />
  );

  return (
    <ToolWorkflow
      config={decryptConfig}
      run={decryptPqc}
      options={options}
      optionsForm={optionsForm}
      actionLabel={assessment.matchedKey ? `Unlock with key “${assessment.matchedKey.label}”` : 'Decrypt'}
      actionDisabled={!assessment.matchedKey && !assessment.inspect?.recipients.some((r) => r.type === 'password')}
      readyNote={
        assessment.inspectError ? (
          <p className="rounded-xl bg-red-50 px-4 py-3 text-xs font-medium text-red-700">{assessment.inspectError}</p>
        ) : undefined
      }
      previewPdf
    />
  );
}

function DecryptOptions({
  file,
  assessment,
  keys,
  password,
  onPassword,
  onAssessment,
  onKeysChanged,
}: {
  file: File | undefined;
  assessment: DecryptAssessment;
  keys: PqcKeyEntry[];
  password: string;
  onPassword: (pw: string) => void;
  onAssessment: (a: DecryptAssessment) => void;
  onKeysChanged: () => void;
}) {
  const [importHex, setImportHex] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    onAssessment({ inspect: null, inspectError: null, matchedKey: null });
    if (!file) return;
    file
      .arrayBuffer()
      .then((buf) => {
        if (!alive) return;
        try {
          const inspect = inspectEnvelope(new Uint8Array(buf));
          const fps = new Set(inspect.recipients.filter((r) => r.type === 'xwing').map((r) => r.keyFpHex));
          const matchedKey = keys.find((k) => fps.has(k.fp)) ?? null;
          onAssessment({ inspect, inspectError: null, matchedKey });
        } catch (e) {
          onAssessment({
            inspect: null,
            inspectError: e instanceof Error ? e.message : 'Not a readable .pqc container.',
            matchedKey: null,
          });
        }
      })
      .catch(() => {
        if (alive) onAssessment({ inspect: null, inspectError: 'Could not read the file.', matchedKey: null });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, keys]);

  const { inspect, inspectError, matchedKey } = assessment;
  const hasPassword = !!inspect?.recipients.some((r) => r.type === 'password');
  const unmatchedKeys = (inspect?.recipients.filter((r) => r.type === 'xwing' && r.keyFpHex) ?? []).filter(
    (r) => !keys.some((k) => k.fp === r.keyFpHex),
  );

  const doImport = async (hex: string) => {
    const res = addKey('Imported key', hex);
    if (res.error) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    setImportHex('');
    setImportOpen(false);
    onKeysChanged();
  };

  if (inspectError) {
    return (
      <p className="flex items-center gap-1.5 text-sm font-medium text-red-600" role="alert">
        <TriangleAlert className="h-4 w-4" aria-hidden="true" />
        {inspectError}
      </p>
    );
  }
  if (!inspect) return null;

  return (
    <div className="space-y-4">
      <div className="space-y-2 text-sm">
        <p className="font-medium text-slate-700">Can be opened with:</p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {hasPassword && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">a password</span>}
          {inspect.recipients
            .filter((r) => r.type === 'xwing')
            .map((r, i) => {
              const k = keys.find((key) => key.fp === r.keyFpHex);
              return k ? (
                <span key={i} className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">
                  your key &ldquo;{k.label}&rdquo; ({k.fp.slice(0, 8)}&hellip;)
                </span>
              ) : (
                <span key={i} className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">
                  a quantum key ({r.keyFpHex?.slice(0, 8)}&hellip;) — not in this browser
                </span>
              );
            })}
        </div>
        <p className="text-xs text-slate-400">Will restore as: {inspect.name || file?.name.replace(/\.pqc$/i, '')}</p>
      </div>

      {matchedKey ? (
        <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Unlocks with your saved key &ldquo;{matchedKey.label}&rdquo; — no password needed.
        </p>
      ) : hasPassword ? (
        <div>
          <Label htmlFor="pqc-decrypt-pw">Password</Label>
          <TextInput
            id="pqc-decrypt-pw"
            type="password"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
            placeholder="The password used to encrypt this file"
            autoComplete="off"
            className="mt-1"
          />
          {unmatchedKeys.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {unmatchedKeys.length === 1 ? 'A quantum key also unlocks this file' : `${unmatchedKeys.length} quantum keys also unlock this file`} — import it below to skip the password.
            </p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Used only inside your browser — never sent anywhere.
          </p>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-sm text-amber-700">
          <TriangleAlert className="h-4 w-4" aria-hidden="true" />
          This file unlocks only with its quantum key — import the .pqkey file that created it.
        </p>
      )}

      {(unmatchedKeys.length > 0 || !matchedKey) && (
        <div>
          {importOpen ? (
            <div className="space-y-2 rounded-xl border border-slate-200 p-4" data-testid="key-import">
              <Label htmlFor="pqc-decrypt-import">Paste the 64-character secret key</Label>
              <textarea
                id="pqc-decrypt-import"
                value={importHex}
                onChange={(e) => setImportHex(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none"
                placeholder="64 hex characters"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="cursor-pointer text-xs font-medium text-brand-700 underline">
                  or choose a .pqkey file
                  <input
                    type="file"
                    accept=".pqkey,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await doImport((await f.text()).trim());
                      e.target.value = '';
                    }}
                  />
                </label>
                <Button onClick={() => void doImport(importHex)} disabled={!isValidSecretHex(importHex)}>
                  Add key
                </Button>
                <Button variant="secondary" onClick={() => setImportOpen(false)}>
                  Cancel
                </Button>
              </div>
              {importError && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-red-600" role="alert">
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  {importError}
                </p>
              )}
            </div>
          ) : (
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Import a quantum key
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
