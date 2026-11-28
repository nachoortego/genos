"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "cn";

/**
 * Opciones excluyentes con radios nativos. Una pastilla blanca se desliza con
 * resorte hasta la opción elegida (navegable con flechas, como cualquier radio).
 */
export function Segmented<T extends string>({
  nombre,
  leyenda,
  opciones,
  valor,
  onChange,
  deshabilitadas = [],
  className,
}: {
  nombre: string;
  leyenda?: string;
  opciones: { valor: T; texto: React.ReactNode }[];
  valor: T;
  onChange: (v: T) => void;
  deshabilitadas?: T[];
  className?: string;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      const el = contenedor.current?.querySelector<HTMLElement>(`[data-valor="${valor}"]`);
      if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth });
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (contenedor.current) ro.observe(contenedor.current);
    return () => ro.disconnect();
  }, [valor, opciones.length]);

  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-2", className)}>
      {leyenda && <legend className="mb-2 text-sm leading-5 font-medium">{leyenda}</legend>}
      <div
        ref={contenedor}
        className="pane relative inline-flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full p-1 [scrollbar-width:none]"
      >
        {pill && (
          <span
            aria-hidden
            className="absolute top-1 bottom-1 left-0 rounded-full bg-white shadow-[0_2px_8px_-2px_rgb(23_51_31/0.2),var(--glass-inner)] transition-[transform,width] duration-[550ms] ease-[var(--spring)]"
            style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
          />
        )}
        {opciones.map((o) => (
          <label
            key={o.valor}
            data-valor={o.valor}
            className="relative z-10 inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap text-ink-muted transition-colors duration-300 hover:text-ink has-checked:text-ink has-disabled:cursor-not-allowed has-disabled:opacity-40 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={nombre}
              value={o.valor}
              checked={valor === o.valor}
              disabled={deshabilitadas.includes(o.valor)}
              onChange={() => onChange(o.valor)}
              className="sr-only"
            />
            {o.texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
