"use client";
import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

// Apple-Dock-style nav: a raised highlight slides to the hovered item (and rests
// on the active one), with the icon + label lifting. CSS transitions only.
export type DockItem = {
  key: string;
  label: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  badge?: React.ReactNode;
};

export function Dock({ items }: { items: DockItem[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const refs = useRef<Array<HTMLElement | null>>([]);
  const [pos, setPos] = useState<{ left: number; width: number } | null>(null);

  const activeIdx = items.findIndex((i) => i.active);
  const target = hover != null ? hover : activeIdx >= 0 ? activeIdx : null;

  const measure = useCallback(() => {
    const el = target != null ? refs.current[target] : null;
    if (el) setPos({ left: el.offsetLeft, width: el.offsetWidth });
  }, [target]);

  useLayoutEffect(() => { measure(); }, [measure, items.length]);
  useLayoutEffect(() => {
    // Re-measure after fonts settle and on resize.
    const id = window.setTimeout(measure, 120);
    window.addEventListener("resize", measure);
    return () => { window.clearTimeout(id); window.removeEventListener("resize", measure); };
  }, [measure]);

  return (
    <div
      className="relative flex items-stretch gap-0.5 rounded-full bg-surface-2/70 p-1"
      onMouseLeave={() => setHover(null)}
    >
      {pos && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-1 top-1 rounded-full bg-surface shadow-pop ring-1 ring-black/[0.03] transition-[left,width] duration-300 ease-[cubic-bezier(.22,1,.36,1)]"
          style={{ left: pos.left, width: pos.width }}
        />
      )}
      {items.map((it, i) => {
        const on = target === i;
        const inner = (
          <span className={`relative z-10 flex flex-col items-center justify-center gap-0.5 px-3.5 py-1 transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${on ? "-translate-y-[2px]" : ""}`}>
            <span className={`transition-colors duration-200 ${on ? "text-brand" : "text-muted"}`} aria-hidden>{it.icon}</span>
            <span className={`inline-flex items-center whitespace-nowrap text-[11px] font-semibold leading-none transition-colors duration-200 ${on ? "text-brand-ink" : "text-muted"}`}>
              {it.label}{it.badge}
            </span>
          </span>
        );
        const setRef = (el: HTMLElement | null) => { refs.current[i] = el; };
        return it.href ? (
          <Link key={it.key} ref={setRef as any} href={it.href} onMouseEnter={() => setHover(i)} aria-current={it.active ? "page" : undefined} className="focus-ring rounded-full">
            {inner}
          </Link>
        ) : (
          <button key={it.key} ref={setRef} onMouseEnter={() => setHover(i)} onClick={it.onClick} aria-pressed={it.active} className="focus-ring rounded-full">
            {inner}
          </button>
        );
      })}
    </div>
  );
}
