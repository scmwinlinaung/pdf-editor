export type ToolCategory = 'organize' | 'convert' | 'optimize' | 'edit' | 'secure';

export interface Faq {
  q: string;
  a: string;
}

export interface ToolConfig {
  /** URL slug → /merge-pdf/ */
  slug: string;
  /** Short display name, e.g. "Merge PDF" */
  name: string;
  /** Page H1, e.g. "Merge PDF files online" */
  h1: string;
  /** One-liner shown under the H1 */
  tagline: string;
  /** Unique meta description (~150–160 chars) */
  metaDescription: string;
  /** Keyword-rich <title> override (~50–60 chars); falls back to "${name} — Free & Private" */
  seoTitle?: string;
  /** Target search keywords — feeds meta keywords + WebApplication JSON-LD */
  keywords?: string[];
  /** Keyword-rich intro copy shown on the tool page below the tool UI */
  intro?: { heading: string; paragraphs: string[] };
  /** lucide-react icon key rendered by <ToolIcon /> */
  icon: string;
  category: ToolCategory;
  accept: string;
  extensions: string[];
  minFiles: number;
  maxFiles: number;
  maxFileMb: number;
  /** merge & jpg-to-pdf let users reorder input files */
  reorderable: boolean;
  /** 4–6 FAQs — feeds FAQSection + FAQPage JSON-LD */
  faqs: Faq[];
  /** 3 steps — feeds the "How to" section + HowTo JSON-LD */
  howTo: string[];
  /** slugs of related tools for cross-linking */
  related: string[];
}

export const CATEGORY_LABELS: Record<ToolCategory, string> = {
  organize: 'Split & Merge',
  convert: 'Convert',
  optimize: 'Optimize',
  edit: 'Edit & Sign',
  secure: 'Security',
};

export const CATEGORY_ORDER: ToolCategory[] = ['organize', 'optimize', 'convert', 'edit', 'secure'];

/** A file produced by a tool, ready for download. */
export interface OutputFile {
  name: string;
  blob: Blob;
}

export interface Progress {
  percent: number; // 0–100
  label?: string;
}

/** Passed to every tool's run() function. */
export interface ToolContext {
  files: File[];
  options: Record<string, unknown>;
  report: (p: Progress) => void;
  signal: AbortSignal;
}
