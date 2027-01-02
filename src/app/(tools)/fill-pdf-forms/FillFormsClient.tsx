'use client';

import { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Eraser, FileWarning, Search } from 'lucide-react';
import { getTool } from '@/lib/tools';
import {
  countFilledFormValues,
  fillForm as toolkitFillForm,
  inspectFormFields,
  type PdfFormField,
} from '@/lib/tools/fillForms';
import { trackFormFill } from '@/lib/analytics/track';
import { ToolWorkflow } from '@/components/tools/ToolWorkflow';
import { ButtonLink, Label, Select, TextInput } from '@/components/ui';
import { useLocale } from '@/i18n/LocaleProvider';
import { clientLocalePath } from '@/i18n/toolCards';
import { SECURITY_TOOLS_UI } from '@/i18n/toolUi/security';

const tool = getTool('fill-pdf-forms')!;

type InspectState =
  | { status: 'loading' }
  | { status: 'ready'; fields: PdfFormField[]; fileName: string }
  | { status: 'error'; message: string; suggestSlug?: string };

interface FormFieldsPanelProps {
  file: File | null;
  inspect: InspectState | null;
  values: Record<string, string | boolean>;
  flatten: boolean;
  filter: string;
  onInspectChange: (state: InspectState | null, initialValues?: Record<string, string | boolean>) => void;
  onValueChange: (name: string, next: string | boolean) => void;
  onFlattenChange: (next: boolean) => void;
  onFilterChange: (next: string) => void;
  onClear: () => void;
}

function FormFieldsPanel({
  file,
  inspect,
  values,
  flatten,
  filter,
  onInspectChange,
  onValueChange,
  onFlattenChange,
  onFilterChange,
  onClear,
}: FormFieldsPanelProps) {
  const { locale, fmt } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  useEffect(() => {
    if (!file) {
      onInspectChange(null, {});
      return;
    }
    let cancelled = false;
    onInspectChange({ status: 'loading' }, {});

    (async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const detected = await inspectFormFields(bytes);
        if (cancelled) return;
        const initial: Record<string, string | boolean> = {};
        for (const f of detected) {
          initial[f.name] = f.type === 'checkbox' ? Boolean(f.checked) : f.value;
        }
        onInspectChange({ status: 'ready', fields: detected, fileName: file.name }, initial);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof Error && 'suggestSlug' in err && typeof err.suggestSlug === 'string') {
          onInspectChange({ status: 'error', message: err.message, suggestSlug: err.suggestSlug });
        } else {
          onInspectChange({
            status: 'error',
            message: err instanceof Error ? err.message : ui.formsReadError,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, onInspectChange]);

  const fields = inspect?.status === 'ready' ? inspect.fields : [];
  const editableCount = useMemo(
    () => fields.filter((f) => !f.readOnly).length,
    [fields],
  );
  const filledCount = useMemo(
    () => countFilledFormValues(fields, values),
    [fields, values],
  );
  const pageCount = useMemo(() => {
    if (fields.length === 0) return 0;
    return Math.max(...fields.map((f) => f.pageIndex)) + 1;
  }, [fields]);

  const visibleFields = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return fields;
    return fields.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.name.toLowerCase().includes(q),
    );
  }, [fields, filter]);

  const groupedByPage = useMemo(() => {
    const groups: Array<{ pageIndex: number; fields: PdfFormField[] }> = [];
    for (const field of visibleFields) {
      const last = groups[groups.length - 1];
      if (last && last.pageIndex === field.pageIndex) {
        last.fields.push(field);
      } else {
        groups.push({ pageIndex: field.pageIndex, fields: [field] });
      }
    }
    return groups;
  }, [visibleFields]);

  if (!inspect || inspect.status === 'loading') {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
        {ui.formsDetecting}
      </div>
    );
  }

  if (inspect.status === 'error') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <div className="flex items-start gap-3">
          <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">{inspect.message}</p>
            {inspect.suggestSlug === 'unlock-pdf' && (
              <div className="mt-3">
                <ButtonLink href={clientLocalePath('/unlock-pdf/', locale)} size="md" variant="secondary">
                  {ui.formsOpenUnlock}
                </ButtonLink>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (inspect.fields.length === 0) {
    return (
      <div
        data-form-empty="true"
        className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700"
      >
        <p className="font-semibold text-slate-900">{ui.formsEmptyTitle}</p>
        <p className="mt-1.5 text-slate-600">{ui.formsEmptyBody}</p>
        <div className="mt-4">
          <ButtonLink href={clientLocalePath('/edit-pdf/', locale)} size="md" variant="secondary">
            {ui.formsOpenEdit}
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2 text-slate-700">
          <CheckSquare className="h-4 w-4 text-brand-600" aria-hidden="true" />
          <span className="font-semibold" data-form-progress="true">
            {fmt(editableCount === 1 ? ui.formsProgressOne : ui.formsProgressMany, {
              filled: filledCount,
              total: editableCount,
            })}
          </span>
          {pageCount > 1 && (
            <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
              {fmt(ui.formsPagesPillMany, { count: pageCount })}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
        >
          <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
          {ui.formsClearBtn}
        </button>
      </div>

      {inspect.fields.length >= 10 && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <TextInput
            type="search"
            value={filter}
            onChange={(e) => onFilterChange(e.target.value)}
            placeholder={ui.formsFilterPlaceholder}
            aria-label={ui.formsFilterAria}
            className="pl-9"
          />
        </div>
      )}

      <div className="space-y-5">
        {groupedByPage.map((group) => (
          <div key={group.pageIndex} className="space-y-3">
            {pageCount > 1 && (
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {fmt(ui.formsPageHeading, { page: group.pageIndex + 1 })}
              </h2>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {group.fields.map((field) => {
                const id = `pdf-field-${field.name}`;
                const currentVal = values[field.name];

                if (field.type === 'checkbox') {
                  return (
                    <label
                      key={field.name}
                      htmlFor={id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors sm:col-span-2 ${
                        currentVal === true
                          ? 'border-brand-400 bg-brand-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      } ${field.readOnly ? 'opacity-60' : ''}`}
                    >
                      <input
                        id={id}
                        type="checkbox"
                        checked={currentVal === true}
                        disabled={field.readOnly}
                        onChange={(e) => onValueChange(field.name, e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-brand-600"
                      />
                      <span className="text-sm font-medium text-slate-800">
                        {field.label}
                        {field.required && <span className="ml-1 text-brand-600">*</span>}
                        {field.readOnly && (
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                            {ui.formsReadOnlyBadge}
                          </span>
                        )}
                      </span>
                    </label>
                  );
                }

                if (field.type === 'radio') {
                  const opts = field.options ?? [];
                  return (
                    <fieldset
                      key={field.name}
                      disabled={field.readOnly}
                      className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:col-span-2"
                    >
                      <legend className="px-1 text-sm font-medium text-slate-800">
                        {field.label}
                        {field.required && <span className="ml-1 text-brand-600">*</span>}
                      </legend>
                      <div className="flex flex-wrap gap-2">
                        {opts.map((opt) => (
                          <label
                            key={opt}
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                              currentVal === opt
                                ? 'border-brand-500 bg-brand-50 font-medium text-brand-700'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`radio-${field.name}`}
                              value={opt}
                              checked={currentVal === opt}
                              onChange={() => onValueChange(field.name, opt)}
                              className="h-3.5 w-3.5 accent-brand-600"
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                }

                if (field.type === 'dropdown' || field.type === 'optionlist') {
                  const opts = field.options ?? [];
                  return (
                    <div key={field.name} className={field.type === 'optionlist' ? 'sm:col-span-2' : ''}>
                      <Label htmlFor={id}>
                        {field.label}
                        {field.required && <span className="ml-1 text-brand-600">*</span>}
                        {field.readOnly && (
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                            {ui.formsReadOnlyBadge}
                          </span>
                        )}
                      </Label>
                      <Select
                        id={id}
                        value={typeof currentVal === 'string' ? currentVal : ''}
                        disabled={field.readOnly}
                        onChange={(e) => onValueChange(field.name, e.target.value)}
                        className="mt-1"
                      >
                        <option value="">{ui.formsSelectPlaceholder}</option>
                        {opts.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                    </div>
                  );
                }

                const strVal = typeof currentVal === 'string' ? currentVal : '';
                return (
                  <div
                    key={field.name}
                    className={field.multiline ? 'sm:col-span-2' : ''}
                  >
                    <Label htmlFor={id}>
                      {field.label}
                      {field.required && <span className="ml-1 text-brand-600">*</span>}
                      {field.readOnly && (
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                          Read-only
                        </span>
                      )}
                    </Label>
                    {field.multiline ? (
                      <textarea
                        id={id}
                        rows={3}
                        value={strVal}
                        readOnly={field.readOnly}
                        maxLength={field.maxLength}
                        onChange={(e) => onValueChange(field.name, e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-2 focus:outline-offset-0 focus:outline-brand-500/40 read-only:bg-slate-50"
                      />
                    ) : (
                      <TextInput
                        id={id}
                        type="text"
                        value={strVal}
                        readOnly={field.readOnly}
                        maxLength={field.maxLength}
                        onChange={(e) => onValueChange(field.name, e.target.value)}
                        className="mt-1 read-only:bg-slate-50"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {visibleFields.length === 0 && (
        <p className="py-4 text-center text-sm text-slate-500">
          {ui.formsNoMatchPrefix} &ldquo;{filter}&rdquo;.
        </p>
      )}

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-sm">
        <input
          type="checkbox"
          checked={flatten}
          onChange={(e) => onFlattenChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-brand-600"
        />
        <span>
          <span className="font-medium text-slate-900">{ui.formsFlattenLabel}</span>
          <span className="mt-0.5 block text-xs text-slate-500">{ui.formsFlattenDesc}</span>
        </span>
      </label>
    </div>
  );
}

export function FillFormsClient() {
  const { locale } = useLocale();
  const ui = SECURITY_TOOLS_UI[locale];
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [flatten, setFlatten] = useState(false);
  const [filter, setFilter] = useState('');
  const [inspect, setInspect] = useState<InspectState | null>(null);

  const fields = inspect?.status === 'ready' ? inspect.fields : [];
  const editableCount = fields.filter((f) => !f.readOnly).length;

  const handleInspectChange = useMemo(
    () => (state: InspectState | null, initialValues?: Record<string, string | boolean>) => {
      setInspect(state);
      if (initialValues !== undefined) {
        setValues(initialValues);
        setFilter('');
      }
    },
    [],
  );

  async function handleRun(ctx: Parameters<typeof toolkitFillForm>[0]) {
    const out = await toolkitFillForm(ctx);
    const vals = (ctx.options?.values as Record<string, string | boolean> | undefined) ?? {};
    const filledCount = Object.values(vals).filter((v) =>
      typeof v === 'boolean' ? v : v.trim().length > 0,
    ).length;
    trackFormFill({
      filledCount,
      totalFields: fields.length,
      flattened: Boolean(ctx.options?.flatten),
    });
    return out;
  }

  return (
    <ToolWorkflow
      config={tool}
      run={handleRun}
      options={{ values, flatten, totalFields: fields.length }}
      optionsForm={({ files }) => (
        <FormFieldsPanel
          file={files[0] ?? null}
          inspect={inspect}
          values={values}
          flatten={flatten}
          filter={filter}
          onInspectChange={handleInspectChange}
          onValueChange={(name, next) => setValues((prev) => ({ ...prev, [name]: next }))}
          onFlattenChange={setFlatten}
          onFilterChange={setFilter}
          onClear={() => setValues({})}
        />
      )}
      actionLabel={ui.formsAction}
      actionDisabled={inspect?.status !== 'ready' || editableCount === 0}
      previewPdf
    />
  );
}
