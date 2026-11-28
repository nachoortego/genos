"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FlaskConical } from "lucide-react";
import type { CampanasAUsar, ElegirPor, Epoca, GrupoMadurez } from "@boilerplate/types";
import { fmtEntero, fmtKgHa } from "@/lib/formato";
import { GRUPOS, nombreGrupoCorto } from "@/lib/gm";
import { simularRecomendacion } from "@/lib/simulacion";
import { kgSemillaHa } from "@/lib/costos";
import { useCostos } from "@/lib/costos-contexto";
import { useCampo } from "@/components/campo-contexto";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { ResultadoGrupoView } from "@/components/resultado-grupo";

const CAMPANAS: CampanasAUsar[] = [5, 7, 10, 12, 15];
const ELEGIR: { valor: ElegirPor; texto: string }[] = [
  { valor: "ambos", texto: "Rinde y margen" },
  { valor: "rinde", texto: "Rinde" },
  { valor: "margen", texto: "Margen" },
];
const TIPO = { fiscalizada: "fiscalizada", uso_propio: "de uso propio" } as const;

/** Valor que se actualiza un rato después del último cambio. */
function useDiferido<T>(valor: T, ms: number): [T, boolean] {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return [diferido, diferido !== valor];
}

export default function QueSembrarPage() {
  const {
    campo,
    epoca: epocaElegida,
    setEpoca,
    ajustes,
    setAjustes,
    gmVisible,
    setGmVisible,
  } = useCampo();
  const { parametros } = useCostos();

  const sinEpoca = (["primera", "segunda"] as Epoca[]).filter(
    (e) => !campo.rindes.some((r) => r.epoca === e),
  );
  const epoca: Epoca =
    sinEpoca.includes(epocaElegida) && sinEpoca.length < 2
      ? epocaElegida === "primera"
        ? "segunda"
        : "primera"
      : epocaElegida;

  const pedido = useMemo(() => ({ epoca, ajustes }), [epoca, ajustes]);
  const [pedidoDiferido, calculando] = useDiferido(pedido, 350);
  const precio = parametros.precioSoja.usdPorT;

  const resultado = useMemo(
    () => simularRecomendacion(campo, pedidoDiferido.epoca, pedidoDiferido.ajustes, precio),
    [campo, pedidoDiferido, precio],
  );

  const gruposEnResultado = resultado?.grupos.map((g) => g.grupoMadurez) ?? [];
  const gmActivo = gruposEnResultado.includes(gmVisible) ? gmVisible : gruposEnResultado[0];
  const grupoActivo = resultado?.grupos.find((g) => g.grupoMadurez === gmActivo);

  const toggleGrupo = (gm: GrupoMadurez) =>
    setAjustes((a) => {
      const activo = a.gruposMadurez.includes(gm);
      if (activo && a.gruposMadurez.length === 1) return a; // al menos uno
      return {
        ...a,
        gruposMadurez: activo
          ? a.gruposMadurez.filter((g) => g !== gm)
          : GRUPOS.filter((g) => g === gm || a.gruposMadurez.includes(g)),
      };
    });

  return (
    <div className="flex flex-col gap-8">
      <Card className="enter-glass flex flex-col gap-6" style={{ "--i": 2 } as React.CSSProperties}>
        <div className="flex flex-wrap gap-x-10 gap-y-5">
          <Segmented
            nombre="epoca"
            leyenda="Época"
            opciones={[
              { valor: "primera", texto: "Primera" },
              { valor: "segunda", texto: "Segunda" },
            ]}
            valor={epoca}
            onChange={setEpoca}
            deshabilitadas={sinEpoca}
          />
          <Segmented
            nombre="elegir"
            leyenda="Elegir por"
            opciones={ELEGIR}
            valor={ajustes.elegirPor}
            onChange={(v) => setAjustes((a) => ({ ...a, elegirPor: v }))}
          />
          <Segmented
            nombre="campanas"
            leyenda="Campañas"
            opciones={CAMPANAS.map((c) => ({ valor: String(c), texto: c }))}
            valor={String(ajustes.campanas)}
            onChange={(v) => setAjustes((a) => ({ ...a, campanas: Number(v) as CampanasAUsar }))}
          />
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="radio"
              className="flex items-baseline justify-between text-sm leading-5 font-medium"
            >
              Radio de búsqueda
              <output htmlFor="radio" className="num text-base font-semibold">
                {fmtEntero(ajustes.radioKm)} km
              </output>
            </label>
            <input
              id="radio"
              type="range"
              min={0}
              max={300}
              step={10}
              value={ajustes.radioKm}
              onChange={(e) => setAjustes((a) => ({ ...a, radioKm: Number(e.target.value) }))}
              className="h-10 w-full cursor-pointer accent-[var(--brand-verde)]"
              aria-describedby="radio-help"
            />
            <span id="radio-help" className="text-[13px] leading-[18px] text-ink-muted">
              Chico deja pocos ensayos; grande mezcla ambientes.
            </span>
          </div>
          <div className="flex flex-col gap-1.5 text-sm leading-5">
            <span className="font-medium">Precio y semilla</span>
            <p className="text-ink-muted">
              Soja a <span className="num text-ink">{fmtEntero(precio)} USD/t</span>, semilla{" "}
              {TIPO[parametros.tipoSemilla]} a{" "}
              <span className="num text-ink">
                {fmtEntero(kgSemillaHa(parametros.siembra))} kg/ha
              </span>
              .{" "}
              <Link
                href={`/campos/${campo.id}/costos`}
                className="font-medium text-link hover:underline"
              >
                Cambiar en Costos
              </Link>
            </p>
          </div>
        </div>

        <fieldset>
          <legend className="mb-2.5 text-sm leading-5 font-medium">Grupos de madurez</legend>
          <div className="flex flex-wrap gap-2">
            {GRUPOS.map((gm) => {
              const activo = ajustes.gruposMadurez.includes(gm);
              return (
                <button
                  key={gm}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => toggleGrupo(gm)}
                  className="pane num inline-flex h-10 cursor-pointer items-center rounded-full px-4 text-sm text-ink-muted transition-[transform,background,color,box-shadow] duration-500 ease-[var(--spring)] hover:-translate-y-px hover:text-ink active:scale-95 aria-pressed:bg-gradient-to-b aria-pressed:from-[var(--primary-hover)] aria-pressed:to-[var(--primary)] aria-pressed:text-primary-foreground aria-pressed:shadow-[0_6px_16px_-6px_rgb(23_51_31/0.5)]"
                >
                  {nombreGrupoCorto(gm)}
                </button>
              );
            })}
          </div>
        </fieldset>
      </Card>

      <section
        className="flex flex-col gap-6"
        aria-labelledby="resultado-titulo"
        aria-busy={calculando}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2
              id="resultado-titulo"
              className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em]"
            >
              Resultado
            </h2>
            {resultado && (
              <p className="mt-1.5 text-[15px] text-ink-muted">
                Ambiente de tu campo:{" "}
                <span className="num font-medium text-ink">{fmtKgHa(resultado.x0.kgHa)}</span>,
                promedio de tus rindes de {resultado.epoca}.
              </p>
            )}
          </div>
          <span
            className={`text-sm text-ink-muted transition-opacity duration-300 ${calculando ? "opacity-100" : "opacity-0"}`}
            aria-live="polite"
          >
            {calculando ? "Recalculando…" : ""}
          </span>
        </div>

        <Alert variant="warning" title="Resultados simulados">
          Todavía no hay ensayos de RECSO cargados. Los ensayos, los cultivares y los rindes de esta
          pantalla son inventados para mostrar cómo se va a ver: no los uses para decidir.
        </Alert>

        {!resultado ? (
          <Alert variant="info" title="Este campo no tiene rindes cargados">
            Cargá al menos un rinde de primera o de segunda en Datos del campo para ubicar el
            ambiente.
          </Alert>
        ) : (
          <div
            className={`flex flex-col gap-6 transition-[opacity,filter] duration-300 ${calculando ? "opacity-50 blur-[1px]" : ""}`}
          >
            {resultado.avisos.map((a) => (
              <Alert key={a} variant="info">
                {a}
              </Alert>
            ))}

            {gruposEnResultado.length > 1 && gmActivo && (
              <Segmented
                nombre="gm-visible"
                opciones={resultado.grupos.map((g) => ({
                  valor: g.grupoMadurez,
                  texto: (
                    <>
                      <span
                        aria-hidden
                        className={`size-2 rounded-full ${g.estado === "ok" && g.ranking.length ? "bg-[var(--brand-verde)]" : "bg-[var(--warning)]"}`}
                      />
                      GM {nombreGrupoCorto(g.grupoMadurez)}
                    </>
                  ),
                }))}
                valor={gmActivo}
                onChange={setGmVisible}
              />
            )}

            {grupoActivo && (
              <ResultadoGrupoView
                key={`${grupoActivo.grupoMadurez}-${pedidoDiferido.epoca}`}
                grupo={grupoActivo}
                x0={resultado.x0.kgHa}
                elegirPor={pedidoDiferido.ajustes.elegirPor}
                epoca={resultado.epoca}
                costos={parametros}
              />
            )}

            <p className="flex items-start gap-2 text-xs leading-4 text-ink-muted">
              <FlaskConical strokeWidth={1.75} className="size-4 shrink-0" aria-hidden />
              Fuente prevista: {resultado.fuente}. Datos: {resultado.versionDatos}. No prometemos
              rindes: el resultado muestra lo que rindieron los cultivares en ensayos cercanos.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
