"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";

/**
 * Pestañas que navegan entre páginas. La pastilla blanca se desliza con
 * resorte hasta la pestaña activa, igual que en Segmented.
 */
export function Pestanas({
  etiqueta,
  items,
}: {
  etiqueta: string;
  items: { href: string; texto: string; icono: LucideIcon }[];
}) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const activa = items.find((i) => i.href === pathname)?.href;

  useLayoutEffect(() => {
    const medir = () => {
      const el = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
      setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [activa]);

  return (
    <nav aria-label={etiqueta} className="max-w-full">
      <div
        ref={ref}
        className="pane relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full p-1 [scrollbar-width:none]"
      >
        {pill && (
          <span
            aria-hidden
            className="absolute top-1 bottom-1 left-0 rounded-full bg-white shadow-[0_2px_8px_-2px_rgb(23_51_31/0.2),var(--glass-inner)] transition-[transform,width] duration-[550ms] ease-[var(--spring)]"
            style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
          />
        )}
        {items.map(({ href, texto, icono: Icono }) => (
          <Link
            key={href}
            href={href}
            aria-current={href === activa ? "page" : undefined}
            className="relative z-10 inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap text-ink-muted transition-colors duration-300 hover:text-ink aria-[current=page]:text-ink"
          >
            <Icono strokeWidth={1.75} className="size-4" aria-hidden />
            {texto}
          </Link>
        ))}
      </div>
    </nav>
  );
}
