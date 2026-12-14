// Minimal OOXML SpreadsheetML writer (xlsx) over the existing jszip dep.
// We only ever need inline strings + numbers — no styles, formulas, or charts —
// so a tiny deterministic writer beats pulling in exceljs (~1 MB UMD) or the
// frozen-on-npm SheetJS build. Covered by scripts/smoke.mjs §23–24.

export interface XlsxCell {
  /** string cells render as inline strings; number cells as bare <v> values */
  type: 'string' | 'number';
  value: string | number;
}

export interface XlsxSheet {
  name: string;
  /** rows of cells; a missing cell is an empty slot (columns preserved) */
  rows: Array<Array<XlsxCell | undefined>>;
}

/** 1-based column number → SpreadsheetML reference (1→A, 27→AA, 703→AAA). */
export function colName(n: number): string {
  let name = '';
  let v = n;
  while (v > 0) {
    const rem = (v - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    v = Math.floor((v - 1) / 26);
  }
  return name;
}

export function cellRef(col: number, row: number): string {
  return `${colName(col)}${row}`;
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Does this string look like a plain number? Thousand separators are stripped;
 * percentages/currencies stay strings so Excel doesn't misread the value.
 */
export function numberLike(s: string): number | null {
  const t = s.trim().replace(/,/g, '');
  if (!/^[+-]?\d{1,15}(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function sheetXml(rows: XlsxSheet['rows']): string {
  const parts: string[] = [];
  rows.forEach((row, ri) => {
    const cells: string[] = [];
    row.forEach((cell, ci) => {
      if (!cell) return;
      const ref = cellRef(ci + 1, ri + 1);
      if (cell.type === 'number') {
        cells.push(`<c r="${ref}"><v>${cell.value}</v></c>`);
      } else {
        cells.push(`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(cell.value))}</t></is></c>`);
      }
    });
    if (cells.length) parts.push(`<row r="${ri + 1}">${cells.join('')}</row>`);
  });
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${parts.join('')}</sheetData></worksheet>`
  );
}

/**
 * Build a minimal .xlsx workbook blob from named sheets. jszip loads lazily,
 * matching the repo's dynamic-import rule for heavy deps.
 */
export async function buildXlsx(sheets: XlsxSheet[]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  const names = sheets.map((s) => escapeXml(s.name));

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      sheets
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join('') +
      `</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`,
  );
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>` +
      sheets
        .map(
          (s, i) =>
            `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
        )
        .join('') +
      `</sheets></workbook>`,
  );
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      sheets
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
        )
        .join('') +
      `</Relationships>`,
  );
  // Excel refuses to open workbooks without a styles part
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`,
  );
  sheets.forEach((s, i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s.rows)));

  // arraybuffer + explicit mime — jszip only stamps the OOXML type in browsers
  return new Blob([await zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
