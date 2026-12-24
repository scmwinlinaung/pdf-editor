/** Shared class strings for the editor toolbar (pdfmaster-parity look). */

export const toolBtn = (active: boolean) =>
  `flex shrink-0 flex-col items-center gap-1 rounded-lg px-2.5 py-2 text-[10px] font-semibold transition-colors ${
    active ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
  }`;

export const menuItemClass =
  'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:pointer-events-none disabled:text-slate-300';
