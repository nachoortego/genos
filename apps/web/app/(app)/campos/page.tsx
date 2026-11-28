"use client";

import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import type { Campo, Epoca } from "@boilerplate/types";
import { useApi } from "@/lib/use-api";
import { fmtCampana, fmtCoord, fmtKgHa } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Isotipo } from "@/components/logo";
import { Cargando, ErrorRemoto } from "@/components/estado";

const COLOR: Record<Epoca, string> = {
  primera: "var(--brand-verde)",
  segunda: "var(--brand-vaina)",
};

/** Barras de rinde por campaña: primera y segunda lado a lado. */
function Rindes({ campo }: { campo: Campo }) {
  const campanas = [...new Set(campo.rindes.map((r) => r.campana))].toSorted().slice(-6);
  if (!campanas.length) return <p className="text-sm text-ink-muted">Sin rindes cargados.</p>;
  const max = Math.max(...campo.rindes.map((r) => r.rindeKgHa));
  return (
    <div>
      <div className="flex h-20 items-end gap-2.5" aria-hidden>
        {campanas.map((c, ci) => (
          <div key={c} className="flex h-full flex-1 items-end justify-center gap-[3px]">
            {(["primera", "segunda"] as Epoca[]).map((e) => {
              const r = campo.rindes.find((x) => x.campana === c && x.epoca === e);
              return (
                <span
                  key={e}
                  className="w-full max-w-3 origin-bottom animate-[genos-crecer_0.9s_var(--spring)_both] rounded-full"
                  style={{
                    height: r ? `${Math.max(8, (r.rindeKgHa / max) * 100)}%` : "4px",
                    background: r ? COLOR[e] : "rgb(23 51 31 / 0.08)",
                    animationDelay: `${200 + ci * 60}ms`,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2.5" aria-hidden>
        {campanas.map((c) => (
          <span key={c} className="num flex-1 text-center text-[11px] text-ink-subtle">
            {fmtCampana(c)}
          </span>
        ))}
      </div>
    </div>
  );
}

function resumen(campo: Campo, e: Epoca) {
  const rs = campo.rindes.filter((r) => r.epoca === e);
  if (!rs.length) return null;
  const prom = Math.round(rs.reduce((s, r) => s + r.rindeKgHa, 0) / rs.length);
  return `${fmtKgHa(prom)} en ${rs.length} ${rs.length === 1 ? "campaña" : "campañas"}`;
}

export default function CamposPage() {
  const { remoto, recargar } = useApi<Campo[]>("/campos");

  return (
    <div className="flex flex-col gap-10">
      <div className="enter flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.045em]">
            Tus campos.
            <br />
            <span className="text-ink-muted">Cada uno, un ambiente.</span>
          </h1>
          <p className="mt-4 max-w-[52ch] text-lg leading-snug font-medium tracking-[-0.01em]">
            Coordenadas y rindes propios por campaña. Si un campo tiene dos ambientes distintos,
            cargalos por separado.
          </p>
        </div>
      </div>

      {remoto.estado === "cargando" && <Cargando etiqueta="Cargando tus campos" />}

      {remoto.estado === "error" && (
        <ErrorRemoto
          titulo="No pudimos traer tus campos"
          mensaje={remoto.mensaje}
          onReintentar={recargar}
        />
      )}

      {remoto.estado === "ok" && remoto.data.length === 0 && (
        <Card className="enter-glass mx-auto flex w-full max-w-md flex-col items-center gap-4 px-8 pt-10 pb-8 text-center">
          <div className="float">
            <Isotipo size={56} />
          </div>
          <h2 className="text-[26px] leading-[1.1] font-bold tracking-[-0.035em]">
            Todavía no cargaste campos
          </h2>
          <p className="text-ink-muted">
            Cargá uno con sus coordenadas y los rindes de soja de tus últimas campañas para ver qué
            cultivares rindieron mejor cerca.
          </p>
          <Button variant="accent" asChild className="mt-2">
            <Link href="/campos/nuevo">
              <Plus strokeWidth={1.75} aria-hidden />
              Cargar campo
            </Link>
          </Button>
        </Card>
      )}

      {remoto.estado === "ok" && remoto.data.length > 0 && (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {remoto.data.map((campo, i) => (
            <li key={campo.id}>
              <Card
                className="enter-glass flex h-full flex-col gap-5 transition-transform duration-500 ease-[var(--spring)] hover:-translate-y-1"
                style={{ "--i": i + 1 } as React.CSSProperties}
              >
                <div>
                  <h2 className="text-[22px] leading-7 font-bold tracking-[-0.025em]">
                    <Link href={`/campos/${campo.id}/recomendacion`} className="hover:underline">
                      {campo.nombre}
                    </Link>
                  </h2>
                  <Badge variant="neutral" className="mt-2">
                    <MapPin strokeWidth={1.75} className="size-3.5" aria-hidden />
                    <span className="num text-xs">
                      {fmtCoord(campo.lat)}, {fmtCoord(campo.lon)}
                    </span>
                  </Badge>
                </div>
                <Rindes campo={campo} />
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  {(["primera", "segunda"] as Epoca[]).map((e) => (
                    <div key={e} className="contents">
                      <dt className="flex items-center gap-2 text-ink-muted">
                        <span
                          aria-hidden
                          className="size-2 rounded-full"
                          style={{ background: COLOR[e] }}
                        />
                        {e === "primera" ? "Primera" : "Segunda"}
                      </dt>
                      <dd className="num">{resumen(campo, e) ?? "Sin datos"}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-auto flex gap-2">
                  <Button size="sm" asChild className="flex-1">
                    <Link href={`/campos/${campo.id}/recomendacion`}>Ver qué sembrar</Link>
                  </Button>
                  <Button size="sm" variant="secondary" asChild>
                    <Link href={`/campos/${campo.id}`}>Editar</Link>
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
