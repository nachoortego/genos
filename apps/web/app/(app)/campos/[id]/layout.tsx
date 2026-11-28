"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Coins, MapPin, PencilLine, Sprout } from "lucide-react";
import type { AjustesRecomendacion, Campo, Epoca, GrupoMadurez } from "@boilerplate/types";
import { useApi } from "@/lib/use-api";
import { fmtCoord, fmtKgHa } from "@/lib/formato";
import { GRUPOS_POR_DEFECTO } from "@/lib/gm";
import { useCostos } from "@/lib/costos-contexto";
import { useRecomendacion } from "@/lib/use-recomendacion";
import { CampoCtx } from "@/components/campo-contexto";
import { Cargando, ErrorRemoto } from "@/components/estado";
import { Badge } from "@/components/ui/badge";
import { Pestanas } from "@/components/ui/pestanas";

/** Valor que se actualiza un rato después del último cambio (el slider de radio dispara muchos). */
function useDiferido<T>(valor: T, ms: number): [T, boolean] {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return [diferido, diferido !== valor];
}

function promedioDe(campo: Campo, epoca: Epoca) {
  const rs = campo.rindes.filter((r) => r.epoca === epoca);
  if (!rs.length) return null;
  return { kgHa: rs.reduce((s, r) => s + r.rindeKgHa, 0) / rs.length, n: rs.length };
}

export default function CampoLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { remoto, recargar } = useApi<Campo>(`/campos/${id}`);
  const [epocaElegida, setEpoca] = useState<Epoca>("primera");
  const [ajustes, setAjustesState] = useState<AjustesRecomendacion>({
    campanas: 5,
    radioKm: 150,
    gruposMadurez: GRUPOS_POR_DEFECTO,
    elegirPor: "ambos",
  });
  const [gmVisible, setGmVisible] = useState<GrupoMadurez>("4c");
  const { parametros } = useCostos();

  const campoOk = remoto.estado === "ok" ? remoto.data : null;
  const sinEpoca = (["primera", "segunda"] as Epoca[]).filter(
    (e) => !campoOk?.rindes.some((r) => r.epoca === e),
  );
  const epoca: Epoca =
    sinEpoca.includes(epocaElegida) && sinEpoca.length < 2
      ? epocaElegida === "primera"
        ? "segunda"
        : "primera"
      : epocaElegida;
  const precio = parametros.precioSoja.usdPorT;
  const pedido = useMemo(() => ({ epoca, ajustes, precio }), [epoca, ajustes, precio]);
  const [pedidoDiferido, esperando] = useDiferido(pedido, 350);
  const recomendacion = useRecomendacion(
    campoOk && sinEpoca.length < 2 ? campoOk.id : null,
    pedidoDiferido,
  );
  // Si cambian los rindes del campo (pestaña Datos), se vuelve a pedir.
  const versionCampo = campoOk?.updatedAt;
  const recargarRecomendacion = recomendacion.recargar;
  useEffect(() => {
    if (versionCampo) recargarRecomendacion();
  }, [versionCampo, recargarRecomendacion]);

  const volver = (
    <Link
      href="/campos"
      className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
    >
      <ArrowLeft strokeWidth={1.75} className="size-4" aria-hidden />
      Campos
    </Link>
  );

  if (remoto.estado === "cargando") {
    return (
      <div className="flex flex-col gap-8">
        {volver}
        <Cargando filas={6} etiqueta="Cargando el campo" />
      </div>
    );
  }
  if (remoto.estado === "error") {
    return (
      <div className="flex flex-col gap-8">
        {volver}
        <ErrorRemoto
          titulo={remoto.status === 404 ? "No encontramos este campo" : "No pudimos traer el campo"}
          mensaje={remoto.mensaje}
          onReintentar={remoto.status === 404 ? undefined : recargar}
        />
      </div>
    );
  }

  const campo = remoto.data;
  const prom = { primera: promedioDe(campo, "primera"), segunda: promedioDe(campo, "segunda") };

  return (
    <CampoCtx.Provider
      value={{
        campo,
        recargar,
        epoca,
        setEpoca,
        sinEpoca,
        ajustes,
        setAjustes: setAjustesState,
        gmVisible,
        setGmVisible,
        recomendacion: {
          remoto: recomendacion.remoto,
          recargar: recomendacion.recargar,
          calculando: esperando || recomendacion.pendiente,
        },
      }}
    >
      <div className="flex flex-col gap-8">
        <div className="enter">
          {volver}
          <h1 className="mt-3 text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.045em]">
            {campo.nombre}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="neutral">
              <MapPin strokeWidth={1.75} className="size-3.5" aria-hidden />
              <span className="num">
                {fmtCoord(campo.lat)}, {fmtCoord(campo.lon)}
              </span>
            </Badge>
            {(["primera", "segunda"] as Epoca[]).map((e) =>
              prom[e] ? (
                <Badge key={e} variant="neutral">
                  De {e}: <span className="num">{fmtKgHa(Math.round(prom[e]!.kgHa))}</span> en{" "}
                  {prom[e]!.n} {prom[e]!.n === 1 ? "campaña" : "campañas"}
                </Badge>
              ) : null,
            )}
          </div>
        </div>

        <div className="enter" style={{ "--i": 1 } as React.CSSProperties}>
          <Pestanas
            etiqueta="Secciones del campo"
            items={[
              { href: `/campos/${campo.id}`, texto: "Qué sembrar", icono: Sprout },
              { href: `/campos/${campo.id}/costos`, texto: "Costos", icono: Coins },
              { href: `/campos/${campo.id}/datos`, texto: "Datos del campo", icono: PencilLine },
            ]}
          />
        </div>

        {children}
      </div>
    </CampoCtx.Provider>
  );
}
