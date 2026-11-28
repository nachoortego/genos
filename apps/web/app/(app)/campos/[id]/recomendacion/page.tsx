"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FlaskConical, MapPin } from "lucide-react";
import type {
  AjustesRecomendacion,
  CampanasAUsar,
  Campo,
  ElegirPor,
  Epoca,
  GrupoMadurez,
} from "@boilerplate/types";
import { useApi } from "@/lib/use-api";
import { fmtCoord, fmtEntero, fmtKgHa, parseNumero } from "@/lib/formato";
import { GRUPOS, GRUPOS_POR_DEFECTO, nombreGrupoCorto } from "@/lib/gm";
import { COSTO_SEMILLA_USD_HA, simularRecomendacion } from "@/lib/simulacion";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Cargando, ErrorRemoto } from "@/components/estado";
import { ResultadoGrupoView } from "@/components/resultado-grupo";

const CAMPANAS: CampanasAUsar[] = [5, 7, 10, 12, 15];
const ELEGIR: { valor: ElegirPor; texto: string }[] = [
  { valor: "ambos", texto: "Rinde y margen" },
  { valor: "rinde", texto: "Rinde" },
  { valor: "margen", texto: "Margen" },
];
// Precio de cosecha del Ministerio, junio 2026. Editable.
const PRECIO_INICIAL = 327;

function promedioDe(campo: Campo, epoca: Epoca) {
  const rs = campo.rindes.filter((r) => r.epoca === epoca);
  if (!rs.length) return null;
  return { kgHa: rs.reduce((s, r) => s + r.rindeKgHa, 0) / rs.length, n: rs.length };
}

/** Valor que se actualiza un rato después del último cambio. */
function useDiferido<T>(valor: T, ms: number): [T, boolean] {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return [diferido, diferido !== valor];
}

export default function RecomendacionPage() {
  const { id } = useParams<{ id: string }>();
  const { remoto, recargar } = useApi<Campo>(`/campos/${id}`);

  const [epocaElegida, setEpoca] = useState<Epoca>("primera");
  const [ajustes, setAjustes] = useState<AjustesRecomendacion>({
    campanas: 5,
    radioKm: 150,
    gruposMadurez: GRUPOS_POR_DEFECTO,
    elegirPor: "ambos",
  });
  const [precioTxt, setPrecioTxt] = useState(String(PRECIO_INICIAL));
  const [gmVisible, setGmVisible] = useState<GrupoMadurez>("4c");

  const campo = remoto.estado === "ok" ? remoto.data : null;
  const prom = campo
    ? { primera: promedioDe(campo, "primera"), segunda: promedioDe(campo, "segunda") }
    : { primera: null, segunda: null };
  const sinEpoca = (["primera", "segunda"] as Epoca[]).filter((e) => !prom[e]);
  const epoca: Epoca =
    sinEpoca.includes(epocaElegida) && sinEpoca.length < 2
      ? epocaElegida === "primera"
        ? "segunda"
        : "primera"
      : epocaElegida;
  const precio = parseNumero(precioTxt);
  const precioValido = precio !== null && precio > 0 && precio < 2000;

  const pedido = useMemo(
    () => ({ epoca, ajustes, precio: precioValido ? precio! : PRECIO_INICIAL }),
    [epoca, ajustes, precio, precioValido],
  );
  const [pedidoDiferido, calculando] = useDiferido(pedido, 350);

  const resultado = useMemo(
    () =>
      campo
        ? simularRecomendacion(
            campo,
            pedidoDiferido.epoca,
            pedidoDiferido.ajustes,
            pedidoDiferido.precio,
          )
        : null,
    [campo, pedidoDiferido],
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

  if (remoto.estado === "cargando") return <Cargando filas={6} etiqueta="Cargando el campo" />;
  if (remoto.estado === "error" || !campo) {
    return (
      <ErrorRemoto
        titulo={
          remoto.estado === "error" && remoto.status === 404
            ? "No encontramos este campo"
            : "No pudimos traer el campo"
        }
        mensaje={remoto.estado === "error" ? remoto.mensaje : ""}
        onReintentar={remoto.estado === "error" && remoto.status === 404 ? undefined : recargar}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="enter">
        <Link
          href="/campos"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.75} className="size-4" aria-hidden />
          Campos
        </Link>
        <h1 className="mt-3 text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.045em]">
          {campo.nombre}
          <br />
          <span className="text-ink-muted">Qué sembrar.</span>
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
          <Link
            href={`/campos/${campo.id}`}
            className="ml-1 text-sm font-medium text-link hover:underline"
          >
            Editar campo
          </Link>
        </div>
      </div>

      <Card className="enter-glass flex flex-col gap-6" style={{ "--i": 1 } as React.CSSProperties}>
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
          <Field
            id="precio"
            label="Precio de la soja, USD/t"
            error={precioValido ? undefined : "Escribí un precio en USD por tonelada."}
            help={`Neto al productor. Semilla de referencia: ${fmtEntero(COSTO_SEMILLA_USD_HA[epoca])} USD/ha.`}
          >
            <Input
              id="precio"
              mono
              inputMode="decimal"
              aria-invalid={!precioValido || undefined}
              value={precioTxt}
              onChange={(e) => setPrecioTxt(e.target.value)}
            />
          </Field>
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
            Cargá al menos un rinde de primera o de segunda para ubicar el ambiente del campo.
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

            {gruposEnResultado.length > 1 && (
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
