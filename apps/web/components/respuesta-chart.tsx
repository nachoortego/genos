"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { fmtEntero, fmtKgHa } from "@/lib/formato";

export type Recta = { cultivar: string; a: number; b: number };

// Colores de serie en el orden del design system (data-1 a data-6). El color
// sigue al cultivar (su posición en el ranking), nunca se reasigna.
const SERIES = [
  "var(--data-1)",
  "var(--data-2)",
  "var(--data-3)",
  "var(--data-4)",
  "var(--data-5)",
];

const ALTO = 340;
const M = { top: 28, left: 56, bottom: 44 };

function pasoLindo(rango: number, divisiones = 5): number {
  const crudo = rango / divisiones;
  const pot = 10 ** Math.floor(Math.log10(crudo));
  const n = crudo / pot;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * pot;
}

function ticks(min: number, max: number, paso: number): number[] {
  const out = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + 1e-9; v += paso) out.push(v);
  return out;
}

/**
 * Rectas de Finlay–Wilkinson (rinde = a + b × media del ensayo) con el
 * ambiente del campo marcado. Muestra por qué el orden puede cambiar según el
 * ambiente: donde dos rectas se cruzan, cambia el primero.
 */
export function RespuestaChart({
  rectas,
  x0,
  dominio,
  etiquetaX0 = "Tu campo",
}: {
  rectas: Recta[];
  x0: number;
  dominio: [number, number];
  etiquetaX0?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(720);
  const [hoverX, setHoverX] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(300, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const derecha = ancho < 520 ? 92 : 124;
  const plotW = ancho - M.left - derecha;
  const plotH = ALTO - M.top - M.bottom;

  const escala = useMemo(() => {
    const [x1, x2] = dominio;
    const ys = rectas.flatMap((r) => [r.a + r.b * x1, r.a + r.b * x2]);
    const pasoY = pasoLindo(Math.max(...ys) - Math.min(...ys), 8);
    const y1 = Math.floor(Math.min(...ys) / pasoY) * pasoY;
    const y2 = Math.ceil(Math.max(...ys) / pasoY) * pasoY;
    return {
      x1,
      x2,
      y1,
      y2,
      pasoX: pasoLindo(x2 - x1),
      pasoY,
      sx: (x: number) => M.left + ((x - x1) / (x2 - x1)) * plotW,
      sy: (y: number) => M.top + plotH - ((y - y1) / (y2 - y1)) * plotH,
    };
  }, [dominio, rectas, plotW, plotH]);

  const { sx, sy } = escala;

  // Etiquetas directas al final de cada recta, separadas para que no se pisen.
  const etiquetas = useMemo(() => {
    const items = rectas
      .map((r, i) => ({ ...r, i, y: sy(r.a + r.b * escala.x2) }))
      .toSorted((p, q) => p.y - q.y);
    for (let k = 1; k < items.length; k++) {
      items[k].y = Math.max(items[k].y, items[k - 1].y + 18);
    }
    return items;
  }, [rectas, sy, escala.x2]);

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const x = escala.x1 + frac * (escala.x2 - escala.x1);
    setHoverX(Math.round(x / 50) * 50);
  };

  const enHover =
    hoverX === null
      ? []
      : rectas.map((r, i) => ({ ...r, i, y: r.a + r.b * hoverX })).toSorted((p, q) => q.y - p.y);

  return (
    <figure className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm leading-5" aria-label="Cultivares">
        {rectas.map((r, i) => (
          <li key={r.cultivar} className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block h-0.5 w-5 rounded-full"
              style={{ background: SERIES[i % SERIES.length] }}
            />
            {r.cultivar}
          </li>
        ))}
      </ul>

      <div ref={ref} className="relative w-full">
        <svg
          width={ancho}
          height={ALTO}
          role="img"
          aria-label={`Rinde esperado de cada cultivar según el ambiente del ensayo, con ${etiquetaX0.toLowerCase()} en ${fmtKgHa(x0)}. Los valores están en la tabla de abajo.`}
          className="block overflow-visible"
        >
          {/* Grilla y ejes, recesivos */}
          {ticks(escala.y1, escala.y2, escala.pasoY).map((v) => (
            <g key={`y${v}`}>
              <line
                x1={M.left}
                x2={M.left + plotW}
                y1={sy(v)}
                y2={sy(v)}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text
                x={M.left - 8}
                y={sy(v)}
                dy="0.32em"
                textAnchor="end"
                className="num fill-[var(--ink-muted)] text-xs"
              >
                {fmtEntero(v)}
              </text>
            </g>
          ))}
          {ticks(escala.x1, escala.x2, escala.pasoX).map((v) => (
            <text
              key={`x${v}`}
              x={sx(v)}
              y={M.top + plotH + 18}
              textAnchor="middle"
              className="num fill-[var(--ink-muted)] text-xs"
            >
              {fmtEntero(v)}
            </text>
          ))}
          <text
            x={M.left + plotW / 2}
            y={ALTO - 4}
            textAnchor="middle"
            className="fill-[var(--ink-muted)] text-xs"
          >
            Ambiente del ensayo: media de todos los cultivares, kg/ha
          </text>
          <text x={M.left - 44} y={M.top - 14} className="fill-[var(--ink-muted)] text-xs">
            Rinde del cultivar, kg/ha
          </text>

          {/* Rectas */}
          {rectas.map((r, i) => (
            <line
              key={r.cultivar}
              x1={sx(escala.x1)}
              y1={sy(r.a + r.b * escala.x1)}
              x2={sx(escala.x2)}
              y2={sy(r.a + r.b * escala.x2)}
              stroke={SERIES[i % SERIES.length]}
              strokeWidth={2}
              strokeLinecap="round"
            />
          ))}

          {/* El campo: una regla vertical en tinta, la pieza que ordena todo */}
          <line
            x1={sx(x0)}
            x2={sx(x0)}
            y1={M.top - 6}
            y2={M.top + plotH}
            stroke="var(--ink)"
            strokeWidth={1.5}
          />
          <g transform={`translate(${sx(x0)}, ${M.top - 6})`}>
            <rect x={-58} y={-20} width={116} height={22} rx={11} fill="var(--surface-inverse)" />
            <text
              y={-5}
              textAnchor="middle"
              className="fill-[var(--ink-inverse)] text-xs font-medium"
            >
              {etiquetaX0}: {fmtEntero(x0)}
            </text>
          </g>
          {rectas.map((r, i) => (
            <circle
              key={`p${r.cultivar}`}
              cx={sx(x0)}
              cy={sy(r.a + r.b * x0)}
              r={4.5}
              fill={SERIES[i % SERIES.length]}
              stroke="var(--surface-100)"
              strokeWidth={2}
            />
          ))}

          {/* Etiquetas directas */}
          {etiquetas.map((r) => (
            <text
              key={`l${r.cultivar}`}
              x={M.left + plotW + 8}
              y={r.y}
              dy="0.32em"
              className="fill-[var(--ink)] text-xs font-medium"
            >
              {r.cultivar}
            </text>
          ))}

          {/* Capa de hover: más grande que las marcas */}
          {hoverX !== null && (
            <line
              x1={sx(hoverX)}
              x2={sx(hoverX)}
              y1={M.top}
              y2={M.top + plotH}
              stroke="var(--ink-muted)"
              strokeDasharray="3 3"
            />
          )}
          <rect
            x={M.left}
            y={M.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHoverX(null)}
          />
        </svg>

        {hoverX !== null && (
          <div
            role="presentation"
            className="pointer-events-none absolute top-8 z-10 min-w-[200px] rounded-md border border-border bg-surface-100 px-3 py-2 text-xs leading-5 shadow-float"
            style={
              sx(hoverX) > ancho / 2
                ? { right: ancho - sx(hoverX) + 12 }
                : { left: sx(hoverX) + 12 }
            }
          >
            <div className="font-medium text-ink-muted">Ambiente de {fmtKgHa(hoverX)}</div>
            {enHover.map((r) => (
              <div key={r.cultivar} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="inline-block size-2 rounded-full"
                    style={{ background: SERIES[r.i % SERIES.length] }}
                  />
                  {r.cultivar}
                </span>
                <span className="num">{fmtEntero(r.y)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
