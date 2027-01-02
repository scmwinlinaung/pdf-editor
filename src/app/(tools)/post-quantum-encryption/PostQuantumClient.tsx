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
  algToKemId,
  exportKeyFile,
  generateAndStoreKey,
  isValidSecretHex,
  keyAlg,
  listKeys,
  removeKey,
  seedOf,
  seedHexLen,
  type PqcKeyAlg,
  type PqcKeyEntry,
} from '@/lib/pqcKeyring';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { Button, Label, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { SHARED_TOOL_UI } from '@/i18n/toolUi/shared';
import { SECURITY_TOOLS_UI, type SecurityToolsUi } from '@/i18n/toolUi/security';

const tool = getTool('post-quantum-encryption')!;
// Narrow the shared registry config per mode so the dropzone filters correctly.
const encryptConfig = { ...tool, accept: 'application/pdf', extensions: ['.pdf'] };
const decryptConfig = { ...tool, accept: '.pqc', extensions: ['.pqc'] };

// Key-algorithm catalog for the picker UI (ids live in the envelope's
// registry; @winlinaung/post-quantum ≥ 0.4 ships all five KEMs).
function getKeyAlgorithms(ui: SecurityToolsUi): Array<{ alg: PqcKeyAlg; label: string; note: string }> {
  return [
    { alg: 'xwing', label: 'X-Wing', note: ui.pqcAlgXwingNote },
    { alg: 'ml-kem-768', label: 'ML-KEM-768', note: ui.pqcAlgMlKem768Note },
    { alg: 'ml-kem-1024', label: 'ML-KEM-1024', note: ui.pqcAlgMlKem1024Note },
    { alg: 'ml-kem-768-p256', label: 'ML-KEM-768-P256', note: ui.pqcAlgP256Note },
    { alg: 'ml-kem-1024-p384', label: 'ML-KEM-1024-P384', note: ui.pqcAlgP384Note },
  ];
}

function algLabel(alg: PqcKeyAlg): string {
  if (alg === 'xwing') return 'X-Wing';
  if (alg === 'ml-kem-768') return 'ML-KEM-768';
  if (alg === 'ml-kem-1024') return 'ML-KEM-1024';
  if (alg === 'ml-kem-768-p256') return 'ML-KEM-768-P256';
  return 'ML-KEM-1024-P384';
}

function AlgorithmSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: PqcKeyAlg;
  onChange: (alg: PqcKeyAlg) => void;
}) {
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const algs = getKeyAlgorithms(ui);
  return (
    <div>
      <Label htmlFor={id}>{ui.pqcAlgLabel}</Label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as PqcKeyAlg)}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
      >
        {algs.map((a) => (
          <option key={a.alg} value={a.alg}>
            {a.label} — {a.note}
          </option>
        ))}
      </select>
    </div>
  );
}

export function PostQuantumClient() {
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const [mode, setMode] = useState<'encrypt' | 'decrypt'>('encrypt');
  return (
    <div className="space-y-5">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="tablist" aria-label={ui.pqcTablistAria}>
        {(
          [
            ['encrypt', ui.pqcTabEncrypt, ShieldCheck],
            ['decrypt', ui.pqcTabDecrypt, Lock],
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
  const { locale } = useLocale();
  const shared = SHARED_TOOL_UI[locale];
  if (!password) return null;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  const label = score <= 2 ? shared.pwWeak : score === 3 ? shared.pwFair : shared.pwStrong;
  const color = score <= 2 ? 'bg-red-500' : score === 3 ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
      <span className="flex h-1.5 w-24 overflow-hidden rounded-full bg-slate-200">
        <span className={`h-full rounded-full ${color}`} style={{ width: `${(score / 5) * 100}%` }} />
      </span>
      {label} {shared.pwSuffix}
    </p>
  );
}

function EncryptView() {
  const { locale } = useLocale();
  const shared = SHARED_TOOL_UI[locale];
  const ui = SECURITY_TOOLS_UI[locale];
  const [method, setMethod] = useState<'password' | 'keys'>('password');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [checkedFps, setCheckedFps] = useState<Set<string>>(new Set());
  const [keysVersion, setKeysVersion] = useState(0);
  const keys = useMemo(() => listKeys(), [keysVersion]);

  const pwValid = password.length >= 8;
  const mismatch = confirm.length > 0 && confirm !== password;
  const chosenKeys = keys.filter((k) => checkedFps.has(k.fp));
  // X-Wing keys ride the legacy wire type 2; ML-KEM keys become type-3 recipients.
  const chosenXwing = chosenKeys.filter((k) => keyAlg(k) === 'xwing');
  const chosenMlkem = chosenKeys.filter((k) => keyAlg(k) !== 'xwing');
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
    keySeeds: chosenXwing.map(seedOf),
    keyCandidates: chosenMlkem.map((k) => ({ seed: seedOf(k), kemId: algToKemId(keyAlg(k))! })),
  };

  const optionsForm = (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-sm">
        {(
          [
            ['password', ui.pqcMethodPassword, Lock],
            ['keys', ui.pqcMethodKeys, KeyRound],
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
            <Label htmlFor="pqc-pw">{ui.pqcPwLabel}</Label>
            <TextInput
              id="pqc-pw"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={ui.pqcPwPlaceholder}
              autoComplete="new-password"
              className="mt-1"
            />
            <PasswordStrength password={password} />
          </div>
          <div>
            <Label htmlFor="pqc-pw-confirm">{ui.confirmPwLabel}</Label>
            <TextInput
              id="pqc-pw-confirm"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={ui.confirmPwPlaceholder}
              autoComplete="new-password"
              aria-invalid={mismatch}
              className="mt-1"
            />
            {mismatch && <p className="mt-1.5 text-xs font-medium text-red-600">{shared.pwMismatch}</p>}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            {ui.pqcPwPrivacyNote}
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
          <span className="font-medium text-slate-600">{ui.pqcUnlockableWith}</span>
          {pwValid && !mismatch && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5">{ui.pqcPasswordChip}</span>
          )}
          {chosenKeys.map((k) => (
            <span key={k.fp} className="rounded-full bg-slate-100 px-2 py-0.5">
              {algLabel(keyAlg(k))} {ui.pqcKeyChipSuffix} &ldquo;{k.label}&rdquo; ({k.fp.slice(0, 8)}&hellip;)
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
      actionLabel={ui.pqcEncryptAction}
      actionDisabled={!hasRecipient}
      readyNote={
        !hasRecipient ? (
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500">
            {method === 'password' ? ui.pqcReadyPw : ui.pqcReadyKeys}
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
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const [stage, setStage] = useState<'idle' | 'label' | 'reveal'>('idle');
  const [label, setLabel] = useState('');
  const [genAlg, setGenAlg] = useState<PqcKeyAlg>('xwing');
  const [newKey, setNewKey] = useState<PqcKeyEntry | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importHex, setImportHex] = useState('');
  const [importLabel, setImportLabel] = useState('');
  const [importAlg, setImportAlg] = useState<PqcKeyAlg>('xwing');
  const [importError, setImportError] = useState<string | null>(null);

  const generate = () => {
    try {
      const entry = generateAndStoreKey(label, genAlg);
      onKeysChanged();
      onKeyAdded(entry.fp);
      setNewKey(entry);
      setStage('reveal');
    } catch (e) {
      setImportError(e instanceof Error ? e.message : ui.pqcKeyGenError);
    }
  };

  const doImport = (hex: string) => {
    const res = addKey(importLabel || ui.pqcImportedKeyDefault, hex, importAlg);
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
          <legend className="mb-1 text-sm font-medium text-slate-700">{ui.pqcKeysLegend}</legend>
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
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">{algLabel(keyAlg(k))}</span>{' '}
                <span className="font-mono text-xs text-slate-400">{k.fp.slice(0, 8)}&hellip;</span>
                <span className="block text-xs text-slate-400">{ui.pqcSavedDatePrefix} {new Date(k.createdAt).toLocaleDateString()}</span>
              </span>
              <button
                type="button"
                aria-label={`${ui.pqcExportKeyAria} ${k.label}`}
                title={ui.pqcExportKeyTitle}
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
                aria-label={`${ui.pqcForgetKeyAria} ${k.label}`}
                title={ui.pqcForgetKeyTitle}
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
            {ui.pqcRevealWarning}
          </p>
          <code className="block max-h-24 overflow-y-auto break-all rounded-lg bg-white p-3 font-mono text-xs text-slate-800 select-all">
            {newKey.sk}
          </code>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={newKey.sk} />
            <Button variant="secondary" onClick={() => exportKeyFile(newKey)}>
              <FileDown className="h-4 w-4" aria-hidden="true" />
              {ui.pqcSaveKeyFile}
            </Button>
            <Button variant="secondary" onClick={() => { setStage('idle'); setNewKey(null); setLabel(''); }}>
              {ui.pqcDoneKeyPrefix} &ldquo;{newKey.label}&rdquo; {ui.pqcDoneKeySuffix}
            </Button>
          </div>
        </div>
      ) : stage === 'label' ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-4" data-testid="key-generate">
          <Label htmlFor="pqc-key-label">{ui.pqcNameKeyLabel}</Label>
          <TextInput
            id="pqc-key-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={ui.pqcNameKeyPlaceholder}
            className="mt-1"
          />
          <AlgorithmSelect id="pqc-key-alg" value={genAlg} onChange={setGenAlg} />
          <div className="flex gap-2">
            <Button onClick={generate}>
              {ui.pqcGenerateKeyBtn}
            </Button>
            <Button variant="secondary" onClick={() => { setStage('idle'); setLabel(''); }}>
              {ui.pqcCancelBtn}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => { setStage('label'); setImportError(null); }}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {ui.pqcGenerateKeyBtn}
          </Button>
          <Button variant="secondary" onClick={() => { setImportOpen((o) => !o); setImportError(null); }}>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {ui.pqcImportKeyBtn}
          </Button>
        </div>
      )}

      {importOpen && stage !== 'reveal' && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-4" data-testid="key-import">
          <Label htmlFor="pqc-key-import">
            {ui.pqcPasteKeyPrefix ? `${ui.pqcPasteKeyPrefix} ` : ''}{seedHexLen(importAlg)}{ui.pqcPasteKeySuffix.startsWith('-') ? '' : ' '}{ui.pqcPasteKeySuffix}
          </Label>
          <textarea
            id="pqc-key-import"
            value={importHex}
            onChange={(e) => setImportHex(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none"
            placeholder={`${seedHexLen(importAlg)} ${ui.pqcHexPlaceholder}`}
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer text-xs font-medium text-brand-700 underline">
              {ui.pqcChoosePqkey}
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
              placeholder={ui.pqcKeyNamePlaceholder}
              className="h-8 w-40 py-1 text-xs"
              aria-label={ui.pqcKeyNameAria}
            />
            <AlgorithmSelect id="pqc-key-import-alg" value={importAlg} onChange={setImportAlg} />
            <Button
              onClick={() => doImport(importHex)}
              disabled={!isValidSecretHex(importHex, importAlg)}
            >
              {ui.pqcAddKeyBtn}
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
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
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
      {copied ? ui.pqcCopiedBtn : ui.pqcCopyBtn}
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
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const [password, setPassword] = useState('');
  const [keysVersion, setKeysVersion] = useState(0);
  const [assessment, setAssessment] = useState<DecryptAssessment>({
    inspect: null,
    inspectError: null,
    matchedKey: null,
  });
  const keys = useMemo(() => listKeys(), [keysVersion]);
  const xwingKeys = keys.filter((k) => keyAlg(k) === 'xwing');
  const mlkemKeys = keys.filter((k) => keyAlg(k) !== 'xwing');

  const options = {
    password: assessment.matchedKey ? undefined : password,
    keys: xwingKeys.map(seedOf),
    kemKeys: mlkemKeys.map((k) => ({ seed: seedOf(k), kemId: algToKemId(keyAlg(k))! })),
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
      actionLabel={
        assessment.matchedKey
          ? `${ui.pqcUnlockWithKeyPrefix} “${assessment.matchedKey.label}”${ui.pqcUnlockWithKeySuffix}`
          : ui.pqcDecryptAction
      }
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
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const [importHex, setImportHex] = useState('');
  const [importAlg, setImportAlg] = useState<PqcKeyAlg>('xwing');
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
          const fps = new Set(
            inspect.recipients.filter((r) => r.type !== 'password').map((r) => (r as { keyFpHex?: string }).keyFpHex ?? ''),
          );
          const matchedKey = keys.find((k) => fps.has(k.fp)) ?? null;
          onAssessment({ inspect, inspectError: null, matchedKey });
        } catch (e) {
          onAssessment({
            inspect: null,
            inspectError: e instanceof Error ? e.message : ui.pqcNotReadableError,
            matchedKey: null,
          });
        }
      })
      .catch(() => {
        if (alive) onAssessment({ inspect: null, inspectError: ui.pqcReadFileError, matchedKey: null });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, keys]);

  const { inspect, inspectError, matchedKey } = assessment;
  const hasPassword = !!inspect?.recipients.some((r) => r.type === 'password');
  const unmatchedKeys = (inspect?.recipients.filter((r) => r.type !== 'password' && r.keyFpHex) ?? []).filter(
    (r) => !keys.some((k) => k.fp === (r as { keyFpHex?: string }).keyFpHex),
  );

  const doImport = async (hex: string) => {
    const res = addKey(ui.pqcImportedKeyDefault, hex, importAlg);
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
        <p className="font-medium text-slate-700">{ui.pqcCanBeOpenedWith}</p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {hasPassword && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{ui.pqcAPasswordChip}</span>}
          {inspect.recipients
            .filter((r) => r.type !== 'password')
            .map((r, i) => {
              const k = keys.find((key) => key.fp === (r as { keyFpHex?: string }).keyFpHex);
              const algName = r.type === 'kem' ? r.kemName : 'X-Wing';
              return k ? (
                <span key={i} className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">
                  {ui.pqcYourKeyPrefix} {algName} {ui.pqcKeyChipSuffix} &ldquo;{k.label}&rdquo; ({k.fp.slice(0, 8)}&hellip;)
                </span>
              ) : (
                <span key={i} className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">
                  {algName} {ui.pqcKeyChipSuffix} ({(r as { keyFpHex?: string }).keyFpHex?.slice(0, 8)}&hellip;) {ui.pqcNotInBrowserSuffix}
                </span>
              );
            })}
        </div>
        <p className="text-xs text-slate-400">{ui.pqcWillRestoreAs} {inspect.name || file?.name.replace(/\.pqc$/i, '')}</p>
      </div>

      {matchedKey ? (
        <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {ui.pqcUnlocksWithSavedPrefix} &ldquo;{matchedKey.label}&rdquo; {ui.pqcUnlocksWithSavedSuffix}
        </p>
      ) : hasPassword ? (
        <div>
          <Label htmlFor="pqc-decrypt-pw">{ui.pqcDecryptPwLabel}</Label>
          <TextInput
            id="pqc-decrypt-pw"
            type="password"
            value={password}
            onChange={(e) => onPassword(e.target.value)}
            placeholder={ui.pqcDecryptPwPlaceholder}
            autoComplete="off"
            className="mt-1"
          />
          {unmatchedKeys.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {unmatchedKeys.length === 1 ? ui.pqcAlsoUnlocksOne : `${unmatchedKeys.length} ${ui.pqcAlsoUnlocksManySuffix}`} — {ui.pqcOnlyKeyWarning}
            </p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            {ui.pqcDecryptPrivacyNote}
          </p>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-sm text-amber-700">
          <TriangleAlert className="h-4 w-4" aria-hidden="true" />
          {ui.pqcOnlyKeyWarning}
        </p>
      )}

      {(unmatchedKeys.length > 0 || !matchedKey) && (
        <div>
          {importOpen ? (
            <div className="space-y-2 rounded-xl border border-slate-200 p-4" data-testid="key-import">
              <Label htmlFor="pqc-decrypt-import">
                {ui.pqcPasteKeyPrefix ? `${ui.pqcPasteKeyPrefix} ` : ''}{seedHexLen(importAlg)}{ui.pqcPasteKeySuffix.startsWith('-') ? '' : ' '}{ui.pqcPasteKeySuffix}
              </Label>
              <textarea
                id="pqc-decrypt-import"
                value={importHex}
                onChange={(e) => setImportHex(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand-500 focus:outline-none"
                placeholder={`${seedHexLen(importAlg)} ${ui.pqcHexPlaceholder}`}
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="cursor-pointer text-xs font-medium text-brand-700 underline">
                  {ui.pqcChoosePqkey}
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
                <AlgorithmSelect id="pqc-decrypt-import-alg" value={importAlg} onChange={setImportAlg} />
                <Button onClick={() => void doImport(importHex)} disabled={!isValidSecretHex(importHex, importAlg)}>
                  {ui.pqcAddKeyBtn}
                </Button>
                <Button variant="secondary" onClick={() => setImportOpen(false)}>
                  {ui.pqcCancelBtn}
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
              {ui.pqcImportQuantumKeyBtn}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
