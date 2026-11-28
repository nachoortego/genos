"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { fmtEntero, fmtKgHa } from "@/lib/formato";

export type Recta = { cultivar: string; a: number; b: number };
export type Punto = { x: number; y: number; etiqueta: string };

// Colores de serie en el orden del design system (data-1 a data-5). El color
// sigue al cultivar (su posición en el ranking), nunca se reasigna.
export const SERIES = [
  "var(--data-1)",
  "var(--data-2)",
  "var(--data-3)",
  "var(--data-4)",
  "var(--data-5)",
];

const ALTO = 360;
const M = { top: 34, left: 56, bottom: 46 };

function pasoLindo(rango: number, divisiones: number): number {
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
 * ambiente del campo marcado. Las rectas se dibujan al aparecer; al elegir un
 * cultivar se resaltan su recta y sus ensayos.
 */
export function RespuestaChart({
  rectas,
  x0,
  dominio,
  seleccionado,
  puntos = [],
  colorSeleccionado,
  etiquetaX0 = "Tu campo",
}: {
  rectas: Recta[];
  x0: number;
  dominio: [number, number];
  seleccionado?: string | null;
  puntos?: Punto[];
  colorSeleccionado?: string;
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

  const etiquetasDirectas = ancho >= 560;
  const derecha = etiquetasDirectas ? 132 : 16;
  const plotW = ancho - M.left - derecha;
  const plotH = ALTO - M.top - M.bottom;

  const escala = useMemo(() => {
    const [x1, x2] = dominio;
    const ys = [
      ...rectas.flatMap((r) => [r.a + r.b * x1, r.a + r.b * x2]),
      ...puntos.map((p) => p.y),
    ];
    const pasoY = pasoLindo(Math.max(...ys) - Math.min(...ys), 7);
    const y1 = Math.floor(Math.min(...ys) / pasoY) * pasoY;
    const y2 = Math.ceil(Math.max(...ys) / pasoY) * pasoY;
    return {
      x1,
      x2,
      y1,
      y2,
      pasoX: pasoLindo(x2 - x1, etiquetasDirectas ? 6 : 4),
      pasoY,
      sx: (x: number) => M.left + ((x - x1) / (x2 - x1)) * plotW,
      sy: (y: number) => M.top + plotH - ((y - y1) / (y2 - y1)) * plotH,
    };
  }, [dominio, rectas, puntos, plotW, plotH, etiquetasDirectas]);

  const { sx, sy } = escala;

  // Etiquetas directas al final de cada recta, separadas para que no se pisen.
  const etiquetas = useMemo(() => {
    const items = rectas
      .map((r, i) => ({ ...r, i, y: sy(r.a + r.b * escala.x2) }))
      .toSorted((p, q) => p.y - q.y);
    for (let k = 1; k < items.length; k++) {
      items[k].y = Math.max(items[k].y, items[k - 1].y + 17);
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

  // La clave cambia con las rectas: al cambiar un ajuste se vuelven a dibujar.
  const clave = rectas.map((r) => `${r.cultivar}${r.a.toFixed(0)}${r.b.toFixed(3)}`).join("|");
  const apagada = (c: string) => !!seleccionado && seleccionado !== c;
  const x0Visible = x0 >= escala.x1 && x0 <= escala.x2;

  return (
    <figure className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm leading-5" aria-label="Cultivares">
        {rectas.map((r, i) => (
          <li
            key={r.cultivar}
            className="flex items-center gap-2 transition-opacity duration-300"
            style={{ opacity: apagada(r.cultivar) ? 0.4 : 1 }}
          >
            <span
              aria-hidden
              className="inline-block h-[3px] w-5 rounded-full"
              style={{ background: SERIES[i % SERIES.length] }}
            />
            {r.cultivar}
          </li>
        ))}
      </ul>

      <div ref={ref} className="relative w-full">
        <svg
          key={clave}
          width={ancho}
          height={ALTO}
          role="img"
          aria-label={`Rinde esperado de cada cultivar según el ambiente del ensayo, con ${etiquetaX0.toLowerCase()} en ${fmtKgHa(x0)}. Los valores están en la tabla.`}
          className="block overflow-visible"
        >
          {ticks(escala.y1, escala.y2, escala.pasoY).map((v) => (
            <g key={`y${v}`}>
              <line
                x1={M.left}
                x2={M.left + plotW}
                y1={sy(v)}
                y2={sy(v)}
                stroke="var(--ink)"
                strokeOpacity={0.07}
              />
              <text
                x={M.left - 10}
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
              y={M.top + plotH + 20}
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
            Ambiente del ensayo (media de los cultivares), kg/ha
          </text>
          <text x={M.left - 44} y={M.top - 18} className="fill-[var(--ink-muted)] text-xs">
            Rinde, kg/ha
          </text>

          {rectas.map((r, i) => (
            <line
              key={r.cultivar}
              pathLength={1}
              x1={sx(escala.x1)}
              y1={sy(r.a + r.b * escala.x1)}
              x2={sx(escala.x2)}
              y2={sy(r.a + r.b * escala.x2)}
              stroke={SERIES[i % SERIES.length]}
              strokeWidth={seleccionado === r.cultivar ? 3 : 2}
              strokeLinecap="round"
              strokeOpacity={apagada(r.cultivar) ? 0.22 : 1}
              className="draw transition-[stroke-opacity,stroke-width] duration-300"
              style={{ "--i": i } as React.CSSProperties}
            />
          ))}

          {/* Ensayos del cultivar elegido */}
          {puntos.map((p, i) => (
            <circle
              key={`${p.etiqueta}${i}`}
              cx={sx(p.x)}
              cy={sy(p.y)}
              r={4.5}
              fill={colorSeleccionado ?? "var(--ink-muted)"}
              stroke="var(--surface-100)"
              strokeWidth={2}
              className="pop"
              style={{ "--i": i * 0.2 - 7.5 } as React.CSSProperties}
            >
              <title>{p.etiqueta}</title>
            </circle>
          ))}

          {x0Visible && (
            <>
              <line
                x1={sx(x0)}
                x2={sx(x0)}
                y1={M.top - 8}
                y2={M.top + plotH}
                stroke="var(--ink)"
                strokeWidth={1.5}
                strokeDasharray="2 4"
                strokeLinecap="round"
              />
              <g transform={`translate(${sx(x0)}, ${M.top - 10})`}>
                <g className="pop">
                  <rect x={-60} y={-22} width={120} height={24} rx={12} fill="var(--brand-monte)" />
                  <text
                    y={-6}
                    textAnchor="middle"
                    className="fill-[var(--brand-crema)] text-xs font-medium"
                  >
                    {etiquetaX0}: {fmtEntero(x0)}
                  </text>
                </g>
              </g>
              {rectas.map((r, i) => (
                <circle
                  key={`p${r.cultivar}`}
                  cx={sx(x0)}
                  cy={sy(r.a + r.b * x0)}
                  r={5}
                  fill={SERIES[i % SERIES.length]}
                  stroke="var(--surface-100)"
                  strokeWidth={2}
                  opacity={apagada(r.cultivar) ? 0.25 : 1}
                  className="pop"
                  style={{ "--i": i } as React.CSSProperties}
                />
              ))}
            </>
          )}

          {etiquetasDirectas &&
            etiquetas.map((r) => (
              <text
                key={`l${r.cultivar}`}
                x={M.left + plotW + 10}
                y={r.y}
                dy="0.32em"
                opacity={apagada(r.cultivar) ? 0.35 : 1}
                className="fill-[var(--ink)] text-xs font-medium"
              >
                {r.cultivar}
              </text>
            ))}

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
            className="glass pointer-events-none absolute top-10 z-10 min-w-[210px] rounded-2xl px-3.5 py-2.5 text-xs leading-5"
            style={
              sx(hoverX) > ancho / 2
                ? { right: ancho - sx(hoverX) + 14 }
                : { left: sx(hoverX) + 14 }
            }
          >
            <div className="mb-0.5 font-medium text-ink-muted">Ambiente de {fmtKgHa(hoverX)}</div>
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
