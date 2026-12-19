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
