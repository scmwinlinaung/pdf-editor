'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { menuItemClass, toolBtn } from './styles';

export interface ToolbarMenuItem {
  label: string;
  icon?: ReactNode;
  onSelect?: () => void;
  disabled?: boolean;
  title?: string;
  /** render a non-interactive divider */
  divider?: boolean;
}

/** Toolbar dropdown (More ▾ / Secure ▾) — closes on outside click or Escape. */
export function ToolbarMenu({ label, icon, title, disabled, items }: {
  label: string;
  icon: ReactNode;
  title?: string;
  disabled?: boolean;
  items: ToolbarMenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocPointerDown(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        title={title ?? label}
        aria-expanded={open}
        className={`${toolBtn(false)} ${disabled ? 'disabled:text-slate-300' : ''}`}
      >
        {icon}
        <span className="flex items-center gap-0.5">
          {label}
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {items.map((item, i) =>
            item.divider ? (
              <div key={i} className="my-1 h-px bg-slate-200" />
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
                disabled={item.disabled}
                title={item.title}
                className={menuItemClass}
              >
                {item.icon}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
