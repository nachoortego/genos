"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Info, TriangleAlert } from "lucide-react";
import type { ElegirPor, ResultadoCultivar, ResultadoGrupo } from "@boilerplate/types";
import { fmtCampana, fmtDecimal, fmtEntero } from "@/lib/formato";
import { nombreGrupo } from "@/lib/gm";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { RespuestaChart } from "@/components/respuesta-chart";

const TH =
  "num px-3.5 py-2.5 text-xs leading-4 font-medium tracking-[0.08em] whitespace-nowrap text-ink-muted uppercase";

function Ensayos({ c }: { c: ResultadoCultivar }) {
  if (!c.ensayos.length) {
    return (
      <p className="sticky left-3.5 max-w-[min(60ch,80vw)] text-sm leading-5 text-ink-muted">
        Este ejemplo no trae la lista de ensayos. Con los datos cargados, acá aparece cada ensayo
        que sostiene el resultado: código, campaña, localidad, distancia, rinde, media y
        significancia.
      </p>
    );
  }
  return (
    <table className="w-full border-collapse text-sm leading-5">
      <caption className="sr-only">Ensayos de {c.cultivar}</caption>
      <thead>
        <tr className="text-left">
          {["Ensayo", "Campaña", "Localidad", "Distancia", "Rinde", "Media", "Signif."].map((h) => (
            <th key={h} scope="col" className={TH}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {c.ensayos.map((e) => (
          <tr key={e.codigo} className="border-t border-border">
            <td className="num px-3.5 py-2">
              {e.codigo}
              {e.fechaInferida && (
                <span
                  className="ml-2 text-ink-muted"
                  title="El código no trae la fecha: se asumió primera época"
                >
                  fecha inferida
                </span>
              )}
            </td>
            <td className="num px-3.5 py-2">{fmtCampana(e.campana)}</td>
            <td className="px-3.5 py-2">{e.localidad}</td>
            <td className="num px-3.5 py-2 text-right">{fmtEntero(e.distanciaKm)} km</td>
            <td className="num px-3.5 py-2 text-right">{fmtEntero(e.rindeKgHa)}</td>
            <td className="num px-3.5 py-2 text-right">{fmtEntero(e.mediaKgHa)}</td>
            <td className="num px-3.5 py-2 text-center">{e.sig ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TablaCultivares({
  cultivares,
  elegirPor,
  conRecomendado,
}: {
  cultivares: ResultadoCultivar[];
  elegirPor: ElegirPor;
  conRecomendado: boolean;
}) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const verRinde = elegirPor !== "margen";
  const verMargen = elegirPor !== "rinde";
  const columnas = 6 + (verRinde ? 2 : 0) + (verMargen ? 1 : 0);

  return (
    <div className="overflow-x-auto rounded-md border border-border bg-surface-100">
      <table className="w-full border-collapse text-sm leading-5">
        <thead>
          <tr className="bg-surface-200 text-left">
            <th scope="col" className={TH}>
              Cultivar
            </th>
            {verRinde && (
              <>
                <th scope="col" className={`${TH} text-right`}>
                  Rinde esperado
                </th>
                <th scope="col" className={`${TH} text-right`}>
                  Rango 80 %
                </th>
              </>
            )}
            {verMargen && (
              <th scope="col" className={`${TH} text-right`}>
                Margen USD/ha
              </th>
            )}
            <th scope="col" className={`${TH} text-right`}>
              Grupo líder
            </th>
            <th scope="col" className={`${TH} text-right`}>
              b
            </th>
            <th scope="col" className={`${TH} text-right`}>
              R²
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Base
            </th>
            <th scope="col" className={`${TH} text-right`}>
              Índice
            </th>
          </tr>
        </thead>
        <tbody>
          {cultivares.map((c, i) => {
            const elegido = conRecomendado && i === 0;
            const open = abierto === c.cultivar;
            return (
              <Fragment key={c.cultivar}>
                <tr
                  aria-selected={elegido || undefined}
                  className="border-t border-border align-top hover:bg-surface-200 aria-selected:bg-surface-200"
                >
                  <th scope="row" className="px-2 py-2 text-left align-top">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`ensayos-${i}`}
                      onClick={() => setAbierto(open ? null : c.cultivar)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-sm px-1.5 text-left font-semibold whitespace-nowrap hover:bg-surface-200"
                    >
                      {open ? (
                        <ChevronDown
                          strokeWidth={1.75}
                          className="size-[18px] text-ink-muted"
                          aria-hidden
                        />
                      ) : (
                        <ChevronRight
                          strokeWidth={1.75}
                          className="size-[18px] text-ink-muted"
                          aria-hidden
                        />
                      )}
                      {c.cultivar}
                      <span className="sr-only">: {open ? "ocultar" : "ver"} sus ensayos</span>
                    </button>
                    {(elegido || c.noDistinguibleDelPrimero || c.extrapolacion) && (
                      <div className="mt-1 flex flex-wrap gap-1.5 pl-7">
                        {elegido && <Badge variant="accent">Recomendado</Badge>}
                        {c.noDistinguibleDelPrimero && (
                          <Badge variant="outline">No se distingue del primero</Badge>
                        )}
                        {c.extrapolacion && (
                          <Badge variant="warning" dot>
                            Extrapolación
                          </Badge>
                        )}
                      </div>
                    )}
                  </th>
                  {verRinde && (
                    <>
                      <td className="num px-3.5 py-3 text-right font-medium">
                        {fmtEntero(c.rindeEsperadoKgHa)}
                      </td>
                      <td className="num px-3.5 py-3 text-right whitespace-nowrap text-ink-muted">
                        {fmtEntero(c.intervalo80[0])} a {fmtEntero(c.intervalo80[1])}
                      </td>
                    </>
                  )}
                  {verMargen && (
                    <td className="num px-3.5 py-3 text-right">{fmtEntero(c.margenUsdHa)}</td>
                  )}
                  <td className="num px-3.5 py-3 text-right whitespace-nowrap">
                    {c.grupoLider.conDato
                      ? `${c.grupoLider.enLider} de ${c.grupoLider.conDato}`
                      : "sin dato"}
                  </td>
                  <td className="num px-3.5 py-3 text-right">{fmtDecimal(c.b, 2)}</td>
                  <td className="num px-3.5 py-3 text-right">{fmtDecimal(c.r2, 2)}</td>
                  <td className="px-3.5 py-3 text-right whitespace-nowrap">
                    <span className="num block">{c.nEnsayos} ensayos</span>
                    <span className="block text-xs leading-4 text-ink-muted">
                      {c.nCampanas} {c.nCampanas === 1 ? "campaña" : "campañas"}, {c.nLocalidades}{" "}
                      {c.nLocalidades === 1 ? "localidad" : "localidades"}
                    </span>
                  </td>
                  <td className="num px-3.5 py-3 text-right">
                    {c.indiceRelativoMedio === null ? "—" : fmtDecimal(c.indiceRelativoMedio, 1)}
                  </td>
                </tr>
                {open && (
                  <tr id={`ensayos-${i}`} className="border-t border-border">
                    <td colSpan={columnas} className="bg-surface-0 px-3.5 py-4">
                      <Ensayos c={c} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ResultadoGrupoView({
  grupo,
  x0,
  elegirPor,
}: {
  grupo: ResultadoGrupo;
  x0: number;
  elegirPor: ElegirPor;
}) {
  const titulo = nombreGrupo(grupo.grupoMadurez);

  if (grupo.estado !== "ok") {
    return (
      <section className="flex flex-col gap-3">
        <h3 className="text-[22px] leading-7 font-semibold tracking-[-0.01em]">{titulo}</h3>
        <Alert variant="warning" title="No alcanzan los ensayos para dar un resultado">
          {grupo.estado === "sin_ensayos"
            ? "No hay ensayos de este grupo dentro del radio y las campañas elegidas."
            : `Hay ensayos en ${grupo.nLocalidades} ${grupo.nLocalidades === 1 ? "localidad" : "localidades"} dentro del radio y hacen falta 3.`}{" "}
          Probá con un radio más grande o con más campañas.
        </Alert>
      </section>
    );
  }

  const ordenados =
    elegirPor === "margen"
      ? grupo.ranking.toSorted((p, q) => q.margenUsdHa - p.margenUsdHa)
      : grupo.ranking;

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h3 className="text-[22px] leading-7 font-semibold tracking-[-0.01em]">{titulo}</h3>
        <p className="mt-1 text-sm leading-5 text-ink-muted">
          {grupo.nEnsayos} ensayos en {grupo.nLocalidades} localidades. Para este ambiente rinde más{" "}
          {ordenados[0].cultivar}
          {ordenados.some((c) => c.noDistinguibleDelPrimero)
            ? ", aunque con estos ensayos no se distingue de los marcados abajo."
            : "."}
        </p>
      </div>

      <RespuestaChart
        rectas={grupo.ranking.map((c) => ({ cultivar: c.cultivar, a: c.a, b: c.b }))}
        x0={x0}
        dominio={[2000, 6000]}
      />
      <p className="-mt-2 max-w-[72ch] text-[13px] leading-[18px] text-ink-muted">
        Cada recta es cómo responde un cultivar al ambiente. Donde la corta la línea de tu campo
        está su rinde esperado. Si dos rectas se cruzan, el orden cambia de un lado al otro del
        cruce.
      </p>

      <p className="flex items-start gap-2 text-sm leading-5">
        {grupo.sensibilidad.primeroCambia ? (
          <>
            <TriangleAlert
              strokeWidth={1.75}
              className="mt-px size-5 shrink-0 text-warning"
              aria-hidden
            />
            <span>
              El primero cambia si el ambiente de tu campo es un 15 % distinto: con menos queda{" "}
              {grupo.sensibilidad.primeroConMenos15} y con más, {grupo.sensibilidad.primeroConMas15}
              . El orden depende de cuánto rinde tu lote frente a los ensayos.
            </span>
          </>
        ) : (
          <>
            <Info strokeWidth={1.75} className="mt-px size-5 shrink-0 text-info" aria-hidden />
            <span>El primero no cambia si el ambiente de tu campo es un 15 % menor o mayor.</span>
          </>
        )}
      </p>

      <TablaCultivares cultivares={ordenados} elegirPor={elegirPor} conRecomendado />

      {grupo.datosInsuficientes.length > 0 && (
        <div className="flex flex-col gap-3">
          <h4 className="text-lg leading-6 font-semibold">Con pocos ensayos</h4>
          <p className="max-w-[72ch] text-sm leading-5 text-ink-muted">
            No llegan a 5 ensayos y 2 campañas cerca de tu campo, así que no entran en el orden. Se
            muestran igual porque suelen ser los cultivares más nuevos.
          </p>
          <TablaCultivares
            cultivares={grupo.datosInsuficientes}
            elegirPor={elegirPor}
            conRecomendado={false}
          />
        </div>
      )}
    </section>
  );
}
