'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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

/** Toolbar dropdown (More ▾ / Secure ▾) — closes on outside click or Escape.
 * The menu renders POSITION:FIXED at the button's viewport coordinates: the
 * toolbar is a scroll container on phones (single tool strip), and an
 * absolute menu inside it would be clipped by the overflow box. */
export function ToolbarMenu({ label, icon, title, disabled, items }: {
  label: string;
  icon: ReactNode;
  title?: string;
  disabled?: boolean;
  items: ToolbarMenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const rect = ref.current?.getBoundingClientRect();
    if (rect) {
      // clamp right edge inside the viewport (menu is 224px + 8px margin)
      setPos({
        top: rect.bottom + 4,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 232)),
      });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDocPointerDown(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    // the menu is viewport-anchored — any scroll/resize moves the anchor
    function onReflow() {
      const rect = ref.current?.getBoundingClientRect();
      if (rect) {
        setPos({
          top: rect.bottom + 4,
          left: Math.max(8, Math.min(rect.left, window.innerWidth - 232)),
        });
      } else {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onReflow, true);
    window.addEventListener('resize', onReflow);
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onReflow, true);
      window.removeEventListener('resize', onReflow);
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
      {open && pos && (
        <div
          style={{ top: pos.top, left: pos.left }}
          className="fixed z-40 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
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
