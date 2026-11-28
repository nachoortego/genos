"use client";

import { Fragment, useState } from "react";
import { ArrowUpDown, ChevronRight, Info, TriangleAlert } from "lucide-react";
import type { ElegirPor, Epoca, ResultadoCultivar, ResultadoGrupo } from "@boilerplate/types";
import {
  cambiosDeOrden,
  costoSemilla,
  kgEquivalentes,
  margen,
  type CostoSemilla,
  type Margen,
  type ParametrosCosto,
} from "@/lib/costos";
import { LISTA_CAMPO_SIMPLE } from "@/lib/precios-lista";
import { fmtCampana, fmtDecimal, fmtEntero } from "@/lib/formato";
import { nombreGrupo } from "@/lib/gm";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { RespuestaChart, SERIES } from "@/components/respuesta-chart";

const TH = "px-3.5 py-3 text-xs leading-4 font-medium whitespace-nowrap text-ink-muted";
const EN_GRAFICO = 5;

const n = (v: number | null, f: (x: number) => string) => (v === null ? "—" : f(v));

function Ensayos({ c }: { c: ResultadoCultivar }) {
  if (!c.ensayos.length) {
    return <p className="text-sm text-ink-muted">Este cultivar no tiene ensayos para listar.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm leading-5">
        <caption className="sr-only">Ensayos de {c.cultivar}</caption>
        <thead>
          <tr className="text-left">
            {["Ensayo", "Campaña", "Localidad", "Distancia", "Rinde", "Media", "Signif."].map(
              (h, i) => (
                <th key={h} scope="col" className={`${TH} ${i >= 3 ? "text-right" : ""}`}>
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {c.ensayos.map((e, i) => (
            <tr
              key={`${e.codigo}${i}`}
              className="enter border-t border-ink/5"
              style={{ "--i": Math.min(i, 12) * 0.5 } as React.CSSProperties}
            >
              <td className="num px-3.5 py-2">{e.codigo}</td>
              <td className="num px-3.5 py-2">{fmtCampana(e.campana)}</td>
              <td className="px-3.5 py-2 whitespace-nowrap">{e.localidad}</td>
              <td className="num px-3.5 py-2 text-right">{fmtEntero(e.distanciaKm)} km</td>
              <td className="num px-3.5 py-2 text-right font-medium">{fmtEntero(e.rindeKgHa)}</td>
              <td className="num px-3.5 py-2 text-right text-ink-muted">
                {fmtEntero(e.mediaKgHa)}
              </td>
              <td className="num px-3.5 py-2 text-right">{e.sig ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Economia = { costo: CostoSemilla; margen: Margen | null };

const FUENTE_CORTA = {
  cultivar: "precio del cultivar",
  referencia_regional: "referencia",
  uso_propio: "uso propio",
} as const;

function textoSemilla(c?: CostoSemilla): string {
  if (!c) return "";
  const fuente =
    c.fuente === "cultivar" && c.detalle.startsWith(LISTA_CAMPO_SIMPLE.nombre)
      ? `lista de ${LISTA_CAMPO_SIMPLE.nombre}`
      : FUENTE_CORTA[c.fuente];
  return `semilla ${fmtEntero(c.usdHa)}, ${fuente}`;
}

function TablaCultivares({
  cultivares,
  elegirPor,
  conRecomendado,
  seleccionado,
  onSeleccionar,
  colores,
  economia,
}: {
  cultivares: ResultadoCultivar[];
  elegirPor: ElegirPor;
  conRecomendado: boolean;
  seleccionado: string | null;
  onSeleccionar: (c: string | null) => void;
  colores: Map<string, string>;
  economia: Map<string, Economia>;
}) {
  const verRinde = elegirPor !== "margen";
  const verMargen = elegirPor !== "rinde";
  const columnas = 6 + (verRinde ? 2 : 0) + (verMargen ? 1 : 0);

  return (
    <div className="pane overflow-x-auto rounded-3xl">
      <table className="w-full border-collapse text-sm leading-5">
        <thead>
          <tr className="text-left">
            <th scope="col" className={`${TH} pl-5`}>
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
                Margen, USD/ha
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
            <th scope="col" className={`${TH} pr-5 text-right`}>
              Índice
            </th>
          </tr>
        </thead>
        <tbody>
          {cultivares.map((c, i) => {
            const elegido = conRecomendado && i === 0;
            const open = seleccionado === c.cultivar;
            const color = colores.get(c.cultivar);
            const idFila = `ensayos-${c.cultivar.replace(/\W/g, "")}`;
            return (
              <Fragment key={c.cultivar}>
                <tr
                  aria-selected={open || undefined}
                  className="enter border-t border-ink/5 align-top transition-colors duration-300 hover:bg-white/50 aria-selected:bg-white/70"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <th scope="row" className="py-2 pr-2 pl-3 text-left">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={idFila}
                      onClick={() => onSeleccionar(open ? null : c.cultivar)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-2 text-left font-semibold whitespace-nowrap transition-colors hover:bg-white"
                    >
                      <ChevronRight
                        strokeWidth={1.75}
                        className={`size-[18px] text-ink-muted transition-transform duration-500 ease-[var(--spring)] ${open ? "rotate-90" : ""}`}
                        aria-hidden
                      />
                      {color && (
                        <span
                          aria-hidden
                          className="inline-block size-2.5 rounded-full"
                          style={{ background: color }}
                        />
                      )}
                      {c.cultivar}
                      <span className="sr-only">: {open ? "ocultar" : "ver"} sus ensayos</span>
                    </button>
                    {(elegido || c.noDistinguibleDelPrimero || c.extrapolacion) && (
                      <div className="mt-1 flex flex-wrap gap-1.5 pl-8">
                        {elegido && <Badge variant="accent">Recomendado</Badge>}
                        {/* El recomendado es el primero: no tiene sentido compararlo consigo mismo. */}
                        {!elegido && c.noDistinguibleDelPrimero && (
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
                      <td className="num px-3.5 py-3.5 text-right font-semibold">
                        {n(c.rindeEsperadoKgHa, fmtEntero)}
                      </td>
                      <td className="num px-3.5 py-3.5 text-right whitespace-nowrap text-ink-muted">
                        {c.intervalo80
                          ? `${fmtEntero(c.intervalo80[0])} a ${fmtEntero(c.intervalo80[1])}`
                          : "—"}
                      </td>
                    </>
                  )}
                  {verMargen && (
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      <span className="num block font-medium">
                        {n(economia.get(c.cultivar)?.margen?.usdHa ?? null, fmtEntero)}
                      </span>
                      <span className="block text-xs leading-4 text-ink-muted">
                        {textoSemilla(economia.get(c.cultivar)?.costo)}
                      </span>
                    </td>
                  )}
                  <td className="num px-3.5 py-3.5 text-right whitespace-nowrap">
                    {c.grupoLider.conDato
                      ? `${c.grupoLider.enLider} de ${c.grupoLider.conDato}`
                      : "sin dato"}
                  </td>
                  <td className="num px-3.5 py-3.5 text-right">
                    {n(c.b, (v) => fmtDecimal(v, 2))}
                  </td>
                  <td className="num px-3.5 py-3.5 text-right">
                    {n(c.r2, (v) => fmtDecimal(v, 2))}
                  </td>
                  <td className="px-3.5 py-3 text-right whitespace-nowrap">
                    <span className="num block">{c.nEnsayos} ensayos</span>
                    <span className="block text-xs leading-4 text-ink-muted">
                      {c.nCampanas} {c.nCampanas === 1 ? "campaña" : "campañas"}, {c.nLocalidades}{" "}
                      {c.nLocalidades === 1 ? "localidad" : "localidades"}
                    </span>
                  </td>
                  <td className="num py-3.5 pr-5 pl-3.5 text-right">
                    {n(c.indiceRelativoMedio, (v) => fmtDecimal(v, 1))}
                  </td>
                </tr>
                {open && (
                  <tr id={idFila} className="border-t border-ink/5">
                    <td colSpan={columnas} className="bg-white/40 px-3 py-3">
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
  epoca,
  costos,
}: {
  grupo: ResultadoGrupo;
  x0: number;
  elegirPor: ElegirPor;
  epoca: Epoca;
  costos: ParametrosCosto;
}) {
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const titulo = nombreGrupo(grupo.grupoMadurez);

  if (grupo.estado !== "ok") {
    return (
      <Alert variant="warning" title={`${titulo}: no alcanzan los ensayos para dar un resultado`}>
        {grupo.estado === "sin_ensayos"
          ? "No hay ensayos de este grupo dentro del radio y las campañas elegidas."
          : `Hay ensayos en ${grupo.nLocalidades} ${grupo.nLocalidades === 1 ? "localidad" : "localidades"} dentro del radio y hacen falta 3.`}{" "}
        Probá con un radio más grande o con más campañas.
      </Alert>
    );
  }

  const precio = costos.precioSoja.usdPorT;
  const economia = new Map<string, Economia>(
    [...grupo.ranking, ...grupo.datosInsuficientes].map((c) => {
      const costo = costoSemilla(c.cultivar, epoca, costos);
      return [
        c.cultivar,
        {
          costo,
          margen:
            c.rindeEsperadoKgHa === null
              ? null
              : margen(c.rindeEsperadoKgHa, c.intervalo80, precio, costo.usdHa),
        },
      ];
    }),
  );
  const margenDe = (c: string) => economia.get(c)?.margen?.usdHa ?? 0;
  const ordenados =
    elegirPor === "margen"
      ? grupo.ranking.toSorted((p, q) => margenDe(q.cultivar) - margenDe(p.cultivar))
      : grupo.ranking;
  const cambios = cambiosDeOrden(
    grupo.ranking.map((c) => c.cultivar),
    new Map(grupo.ranking.map((c) => [c.cultivar, margenDe(c.cultivar)])),
  );
  const primeroPorMargen = cambios.find((c) => c.puestoMargen === 1);
  // El gráfico sigue el orden de la tabla (por margen, si se elige por margen).
  const enGrafico = ordenados.slice(0, EN_GRAFICO);
  const colores = new Map(enGrafico.map((c, i) => [c.cultivar, SERIES[i]]));
  const todos = [...grupo.ranking, ...grupo.datosInsuficientes];
  const elegido = todos.find((c) => c.cultivar === seleccionado);
  const [m1, m2] = grupo.rangoMediasKgHa ?? [x0 - 1000, x0 + 1000];
  const dominio: [number, number] = [
    Math.floor(Math.min(m1, x0) / 250) * 250,
    Math.ceil(Math.max(m2, x0) / 250) * 250,
  ];

  return (
    <section className="flex flex-col gap-5">
      <p className="text-[15px] leading-6 text-ink-muted">
        {grupo.nEnsayos} ensayos en {grupo.nLocalidades} localidades
        {grupo.campanasUsadas?.length ? (
          <>
            , de las campañas{" "}
            <span className="num text-ink">{grupo.campanasUsadas.map(fmtCampana).join(", ")}</span>
          </>
        ) : null}
        .{" "}
        {ordenados[0] ? (
          <>
            Para el ambiente de tu campo {elegirPor === "margen" ? "deja más margen" : "rinde más"}{" "}
            <strong className="font-semibold text-ink">{ordenados[0].cultivar}</strong>
            {ordenados.some((c) => c.noDistinguibleDelPrimero)
              ? ", aunque con estos ensayos no se distingue de los marcados abajo."
              : "."}
          </>
        ) : (
          "Ningún cultivar llega a 5 ensayos en 2 campañas: probá con más campañas o más radio."
        )}
      </p>

      {enGrafico.length > 0 && (
        <Card className="enter-glass p-5 sm:p-7" style={{ "--i": 1 } as React.CSSProperties}>
          <RespuestaChart
            rectas={enGrafico.map((c) => ({ cultivar: c.cultivar, a: c.a!, b: c.b! }))}
            x0={x0}
            dominio={dominio}
            seleccionado={seleccionado}
            colorSeleccionado={seleccionado ? colores.get(seleccionado) : undefined}
            puntos={
              elegido?.ensayos.map((e) => ({
                x: e.mediaKgHa,
                y: e.rindeKgHa,
                etiqueta: `${e.codigo}: ${fmtEntero(e.rindeKgHa)} kg/ha con media ${fmtEntero(e.mediaKgHa)}`,
              })) ?? []
            }
          />
          <p className="mt-3 max-w-[76ch] text-[13px] leading-[18px] text-ink-muted">
            Cada recta es cómo responde un cultivar al ambiente; se muestran los {enGrafico.length}{" "}
            primeros. Donde la corta la línea de tu campo está su rinde esperado. Tocá un cultivar
            en la tabla para ver sus ensayos en el gráfico.
          </p>
        </Card>
      )}

      {ordenados[0] && (
        <p className="enter flex items-start gap-2 text-sm leading-5">
          {grupo.sensibilidad.primeroCambia ? (
            <>
              <TriangleAlert
                strokeWidth={1.75}
                className="mt-px size-5 shrink-0 text-warning"
                aria-hidden
              />
              <span>
                El primero cambia si el ambiente de tu campo es un 15 % distinto: con menos queda{" "}
                {grupo.sensibilidad.primeroConMenos15} y con más,{" "}
                {grupo.sensibilidad.primeroConMas15}. El orden depende de cuánto rinde tu lote
                frente a los ensayos.
              </span>
            </>
          ) : (
            <>
              <Info strokeWidth={1.75} className="mt-px size-5 shrink-0 text-info" aria-hidden />
              <span>El primero no cambia si el ambiente de tu campo es un 15 % menor o mayor.</span>
            </>
          )}
        </p>
      )}

      {elegirPor !== "rinde" && ordenados[0] && (
        <p className="enter flex items-start gap-2 text-sm leading-5">
          <ArrowUpDown
            strokeWidth={1.75}
            className={`mt-px size-5 shrink-0 ${primeroPorMargen ? "text-warning" : "text-info"}`}
            aria-hidden
          />
          {primeroPorMargen ? (
            <span>
              Por margen sobre semilla pasa primero {primeroPorMargen.cultivar}: su semilla cuesta
              menos y eso compensa los kilos de diferencia. Con {fmtEntero(precio)} USD/t, cada 10
              USD/ha de semilla equivalen a {fmtEntero(kgEquivalentes(10, precio))} kg/ha.
            </span>
          ) : cambios.length ? (
            <span>
              Por margen el primero es el mismo, pero cambian puestos más abajo:{" "}
              {cambios.map((c) => `${c.cultivar} queda ${c.puestoMargen}.º`).join(", ")}.
            </span>
          ) : (
            <span>
              Por margen sobre semilla el orden es el mismo que por rinde: la diferencia de semilla
              no alcanza a mover a nadie.
            </span>
          )}
        </p>
      )}

      {ordenados.length > 0 && (
        <TablaCultivares
          cultivares={ordenados}
          elegirPor={elegirPor}
          conRecomendado
          seleccionado={seleccionado}
          onSeleccionar={setSeleccionado}
          colores={colores}
          economia={economia}
        />
      )}

      {grupo.datosInsuficientes.length > 0 && (
        <div className="mt-4 flex flex-col gap-3">
          <h3 className="text-lg leading-6 font-semibold tracking-[-0.01em]">Con pocos ensayos</h3>
          <p className="max-w-[72ch] text-sm leading-5 text-ink-muted">
            No llegan a 5 ensayos o a 2 campañas cerca de tu campo, así que no entran en el orden.
            Se muestran igual porque suelen ser los cultivares más nuevos.
          </p>
          <TablaCultivares
            cultivares={grupo.datosInsuficientes}
            elegirPor={elegirPor}
            conRecomendado={false}
            seleccionado={seleccionado}
            onSeleccionar={setSeleccionado}
            colores={colores}
            economia={economia}
          />
        </div>
      )}
    </section>
  );
}
