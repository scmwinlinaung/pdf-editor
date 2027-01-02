import {
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFName,
  PDFOptionList,
  PDFRadioGroup,
  PDFRef,
  PDFTextField,
} from '@cantoo/pdf-lib';
import { getPdfLib } from '../core/pdfLib';
import { ToolSuggestError } from '../errors';
import type { OutputFile, ToolContext } from '../types';

export type FormFieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'optionlist';

export interface PdfFormField {
  /** Exact AcroForm partial/full field name used when writing values back. */
  name: string;
  type: FormFieldType;
  /** 0-indexed page number of the field's widget annotation (defaults to 0). */
  pageIndex: number;
  /** Clean human-readable label derived from the PDF field name. */
  label: string;
  /** Current string value (for checkbox: 'true' | 'false'; for radio/dropdown/optionlist: selected option or ''). */
  value: string;
  checked?: boolean;
  options?: string[];
  readOnly: boolean;
  required: boolean;
  multiline?: boolean;
  maxLength?: number;
}

export interface FillFormOptions {
  /** Map of exact field name → value (string for text/radio/dropdown/optionlist, boolean for checkbox). */
  values: Record<string, string | boolean>;
  /** Flatten filled fields into static page content so they are no longer editable. */
  flatten?: boolean;
  /** Suffix appended to the output file name (default: 'filled'). */
  outputSuffix?: string;
}

export interface FillFormResult {
  bytes: Uint8Array;
  totalFields: number;
  filledCount: number;
  skippedReadOnly: number;
  flattened: boolean;
}

/** Turn hierarchical PDF field names (e.g. "form1[0].Page1[0].first_name[0]")
 * into readable form labels ("First Name"). */
export function humanizeFieldName(name: string): string {
  // Take the most specific segment of dot-separated hierarchical names
  const leaf = name.split('.').pop() ?? name;
  const cleaned = leaf
    .replace(/\[\d+\]/g, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return name;
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Build a map from indirect annotation ref tag → 0-based page index so fields
 * can be grouped or badged by page without quadratic scans. */
function buildAnnotPageMap(pdfDoc: PDFDocument): Map<string, number> {
  const map = new Map<string, number>();
  const pages = pdfDoc.getPages();
  for (let i = 0; i < pages.length; i += 1) {
    const annots = pdfDoc.context.lookup(pages[i].node.get(PDFName.of('Annots')));
    if (!(annots instanceof PDFArray)) continue;
    for (let j = 0; j < annots.size(); j += 1) {
      const entry = annots.get(j);
      if (entry instanceof PDFRef) {
        const tag = entry.toString();
        if (!map.has(tag)) map.set(tag, i);
      }
    }
  }
  return map;
}

function fieldPageIndex(field: { acroField: { getWidgets(): Array<{ dict: unknown; ref?: unknown }> } }, refMap: Map<string, number>): number {
  try {
    const widgets = field.acroField.getWidgets();
    for (const w of widgets) {
      if (w.ref instanceof PDFRef) {
        const hit = refMap.get(w.ref.toString());
        if (hit !== undefined) return hit;
      }
      // Fallback: check /P page dict reference if present
      const pRef = (w.dict as { get?: (k: unknown) => unknown })?.get?.(PDFName.of('P'));
      if (pRef instanceof PDFRef) {
        const hit = refMap.get(pRef.toString());
        if (hit !== undefined) return hit;
      }
    }
  } catch {
    // non-fatal — default to page 0
  }
  return 0;
}

async function loadForForms(bytes: Uint8Array): Promise<PDFDocument> {
  const { PDFDocument: Doc } = await getPdfLib();
  try {
    return await Doc.load(bytes, { updateMetadata: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/encrypt|password/i.test(msg)) {
      throw new ToolSuggestError(
        'This PDF is password-protected. Unlock it first, then fill its form.',
        'unlock-pdf',
      );
    }
    throw err;
  }
}

/** Inspect all fillable AcroForm fields in a PDF document. Non-fillable widgets
 * (push buttons, signature placeholders) are omitted from the returned list. */
export async function inspectFormFields(bytes: Uint8Array): Promise<PdfFormField[]> {
  const pdfDoc = await loadForForms(bytes);
  let form;
  try {
    form = pdfDoc.getForm();
  } catch {
    return [];
  }

  let rawFields;
  try {
    rawFields = form.getFields();
  } catch {
    return [];
  }

  const annotPages = buildAnnotPageMap(pdfDoc);
  const fields: PdfFormField[] = [];
  const seenNames = new Set<string>();

  for (const field of rawFields) {
    const name = field.getName();
    if (!name || seenNames.has(name)) continue;

    const readOnly = field.isReadOnly();
    const required = field.isRequired();
    const pageIndex = fieldPageIndex(field as never, annotPages);
    const label = humanizeFieldName(name);

    if (field instanceof PDFTextField) {
      seenNames.add(name);
      let multiline = false;
      let maxLength: number | undefined;
      try {
        multiline = field.isMultiline();
      } catch {
        // ignore
      }
      try {
        maxLength = field.getMaxLength();
      } catch {
        // ignore
      }
      fields.push({
        name,
        type: 'text',
        pageIndex,
        label,
        value: field.getText() ?? '',
        readOnly,
        required,
        multiline,
        ...(maxLength !== undefined ? { maxLength } : {}),
      });
    } else if (field instanceof PDFCheckBox) {
      seenNames.add(name);
      let checked = false;
      try {
        checked = field.isChecked();
      } catch {
        // ignore
      }
      fields.push({
        name,
        type: 'checkbox',
        pageIndex,
        label,
        value: checked ? 'true' : 'false',
        checked,
        readOnly,
        required,
      });
    } else if (field instanceof PDFRadioGroup) {
      seenNames.add(name);
      let options: string[] = [];
      let selected = '';
      try {
        options = field.getOptions();
      } catch {
        // ignore
      }
      try {
        selected = field.getSelected() ?? '';
      } catch {
        // ignore
      }
      fields.push({
        name,
        type: 'radio',
        pageIndex,
        label,
        value: selected,
        options,
        readOnly,
        required,
      });
    } else if (field instanceof PDFDropdown) {
      seenNames.add(name);
      let options: string[] = [];
      let selected = '';
      try {
        options = field.getOptions();
      } catch {
        // ignore
      }
      try {
        selected = field.getSelected()[0] ?? '';
      } catch {
        // ignore
      }
      fields.push({
        name,
        type: 'dropdown',
        pageIndex,
        label,
        value: selected,
        options,
        readOnly,
        required,
      });
    } else if (field instanceof PDFOptionList) {
      seenNames.add(name);
      let options: string[] = [];
      let selected = '';
      try {
        options = field.getOptions();
      } catch {
        // ignore
      }
      try {
        selected = field.getSelected()[0] ?? '';
      } catch {
        // ignore
      }
      fields.push({
        name,
        type: 'optionlist',
        pageIndex,
        label,
        value: selected,
        options,
        readOnly,
        required,
      });
    }
  }

  return fields;
}

/** Count how many editable fields currently have a non-empty value / checked box. */
export function countFilledFormValues(
  fields: PdfFormField[],
  values: Record<string, string | boolean>,
): number {
  let count = 0;
  for (const field of fields) {
    if (field.readOnly) continue;
    const val = values[field.name];
    if (field.type === 'checkbox') {
      if (val === true) count += 1;
    } else if (typeof val === 'string' && val.trim().length > 0) {
      count += 1;
    }
  }
  return count;
}

/** Fill AcroForm fields in `bytes` and optionally flatten them into static PDF
 * page content. Silently skips unknown or read-only fields, and tolerates
 * missing appearance streams on quirky real-world PDFs. */
export async function fillPdfForm(
  bytes: Uint8Array,
  options: FillFormOptions,
): Promise<FillFormResult> {
  const pdfDoc = await loadForForms(bytes);
  const form = pdfDoc.getForm();
  const rawFields = form.getFields();
  const values = options.values ?? {};

  let filledCount = 0;
  let skippedReadOnly = 0;
  const touchedFields: Array<(typeof rawFields)[number]> = [];

  for (const field of rawFields) {
    const name = field.getName();
    if (!(name in values)) continue;
    if (field.isReadOnly()) {
      skippedReadOnly += 1;
      continue;
    }
    const val = values[name];

    try {
      if (field instanceof PDFTextField) {
        const text = typeof val === 'string' ? val : String(val ?? '');
        const maxLen = (() => {
          try {
            return field.getMaxLength();
          } catch {
            return undefined;
          }
        })();
        const clipped = maxLen !== undefined && maxLen > 0 ? text.slice(0, maxLen) : text;
        field.setText(clipped);
        if (clipped.length > 0) filledCount += 1;
        touchedFields.push(field);
      } else if (field instanceof PDFCheckBox) {
        const wantChecked = typeof val === 'boolean' ? val : val === 'true' || val === '1' || val === 'yes';
        if (wantChecked) {
          field.check();
          filledCount += 1;
        } else {
          field.uncheck();
        }
        touchedFields.push(field);
      } else if (field instanceof PDFRadioGroup) {
        const opt = typeof val === 'string' ? val : String(val ?? '');
        if (opt) {
          const opts = field.getOptions();
          if (opts.includes(opt)) {
            field.select(opt);
            filledCount += 1;
            touchedFields.push(field);
          }
        }
      } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
        const opt = typeof val === 'string' ? val : String(val ?? '');
        if (opt) {
          const opts = field.getOptions();
          if (opts.includes(opt)) {
            field.select(opt);
            filledCount += 1;
            touchedFields.push(field);
          }
        }
      }
    } catch {
      // Skip a malformed individual field rather than failing the whole form
    }
  }

  // Refresh appearance streams for fields that support it so viewers render the
  // newly filled values reliably even without regenerating appearances.
  if (touchedFields.length > 0) {
    let defaultFont: Awaited<ReturnType<PDFDocument['embedStandardFont']>> | undefined;
    try {
      const { StandardFonts } = await getPdfLib();
      defaultFont = await pdfDoc.embedStandardFont(StandardFonts.Helvetica);
    } catch {
      defaultFont = undefined;
    }
    for (const field of touchedFields) {
      if (!defaultFont) break;
      try {
        if (
          field instanceof PDFTextField ||
          field instanceof PDFDropdown ||
          field instanceof PDFOptionList
        ) {
          field.updateAppearances(defaultFont);
        } else if (field instanceof PDFCheckBox) {
          field.updateAppearances();
        } else if (field instanceof PDFRadioGroup) {
          field.updateAppearances();
        }
      } catch {
        // Some PDFs omit /DR default fonts or have broken /DA dicts — keep the value
      }
    }
  }

  let flattened = false;
  if (options.flatten) {
    try {
      form.flatten({ updateFieldAppearances: false });
      flattened = true;
    } catch {
      try {
        form.flatten({ updateFieldAppearances: true });
        flattened = true;
      } catch {
        // Fall back to marking fields read-only if one exotic field breaks flatten()
        for (const field of rawFields) {
          try {
            field.enableReadOnly();
          } catch {
            // ignore
          }
        }
        flattened = false;
      }
    }
  }

  const outBytes = await pdfDoc.save();
  return {
    bytes: outBytes,
    totalFields: rawFields.length,
    filledCount,
    skippedReadOnly,
    flattened,
  };
}

/** Standard ToolContext engine wrapper for ToolWorkflow. */
export async function fillForm({
  files,
  options,
  report,
  signal,
}: ToolContext): Promise<OutputFile[]> {
  const file = files[0];
  const base = file.name.replace(/\.pdf$/i, '');
  const values = (options?.values as Record<string, string | boolean> | undefined) ?? {};
  const flatten = Boolean(options?.flatten);
  const suffix = typeof options?.outputSuffix === 'string' ? options.outputSuffix : 'filled';

  report({ percent: 15, label: 'Reading PDF form…' });
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();

  report({ percent: 55, label: flatten ? 'Filling and flattening form…' : 'Filling form fields…' });
  const res = await fillPdfForm(bytes, { values, flatten, outputSuffix: suffix });
  signal.throwIfAborted();

  report({ percent: 100 });
  const outName = suffix ? `${base}-${suffix}.pdf` : `${base}.pdf`;
  return [
    {
      name: outName,
      blob: new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' }),
    },
  ];
}
