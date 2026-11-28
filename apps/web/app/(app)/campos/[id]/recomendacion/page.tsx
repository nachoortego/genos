"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type {
  AjustesRecomendacion,
  CampanasAUsar,
  Campo,
  ElegirPor,
  Epoca,
  GrupoMadurez,
} from "@boilerplate/types";
import { useApi } from "@/lib/use-api";
import { fmtCoord, fmtEntero, fmtKgHa } from "@/lib/formato";
import { GRUPOS, GRUPOS_POR_DEFECTO, nombreGrupoCorto } from "@/lib/gm";
import { EJEMPLO_RECOMENDACION, PRECIO_EJEMPLO } from "@/lib/ejemplo-recomendacion";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Cargando, ErrorRemoto } from "@/components/estado";
import { ResultadoGrupoView } from "@/components/resultado-grupo";

const CAMPANAS: CampanasAUsar[] = [5, 7, 10, 12, 15];
const ELEGIR: { valor: ElegirPor; texto: string }[] = [
  { valor: "ambos", texto: "Rinde y margen" },
  { valor: "rinde", texto: "Rinde" },
  { valor: "margen", texto: "Margen" },
];

/** Grupo de opciones excluyentes con radios nativos, con forma de selector segmentado. */
function Segmentado<T extends string>({
  nombre,
  leyenda,
  opciones,
  valor,
  onChange,
  deshabilitadas = [],
}: {
  nombre: string;
  leyenda: string;
  opciones: { valor: T; texto: string }[];
  valor: T;
  onChange: (v: T) => void;
  deshabilitadas?: T[];
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm leading-5 font-medium">{leyenda}</legend>
      <div className="inline-flex w-fit rounded-sm border border-border-strong bg-surface-100 p-0.5">
        {opciones.map((o) => (
          <label
            key={o.valor}
            className="relative inline-flex min-h-10 cursor-pointer items-center rounded-[8px] px-3.5 text-sm font-medium text-ink-muted has-checked:bg-primary has-checked:text-primary-foreground has-disabled:cursor-not-allowed has-disabled:opacity-45 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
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

function promedioDe(campo: Campo, epoca: Epoca) {
  const rs = campo.rindes.filter((r) => r.epoca === epoca);
  if (!rs.length) return null;
  return { kgHa: rs.reduce((s, r) => s + r.rindeKgHa, 0) / rs.length, n: rs.length };
}

export default function RecomendacionPage() {
  const { id } = useParams<{ id: string }>();
  const { remoto, recargar } = useApi<Campo>(`/campos/${id}`);

  const [epoca, setEpoca] = useState<Epoca>("primera");
  const [ajustes, setAjustes] = useState<AjustesRecomendacion>({
    campanas: 5,
    radioKm: 150,
    gruposMadurez: GRUPOS_POR_DEFECTO,
    elegirPor: "ambos",
  });
  const [precio, setPrecio] = useState(String(PRECIO_EJEMPLO.usdPorT));

  const toggleGrupo = (gm: GrupoMadurez) =>
    setAjustes((a) => ({
      ...a,
      gruposMadurez: a.gruposMadurez.includes(gm)
        ? a.gruposMadurez.filter((g) => g !== gm)
        : GRUPOS.filter((g) => g === gm || a.gruposMadurez.includes(g)),
    }));

  if (remoto.estado === "cargando") return <Cargando filas={6} etiqueta="Cargando el campo" />;
  if (remoto.estado === "error") {
    return (
      <ErrorRemoto
        titulo={remoto.status === 404 ? "No encontramos este campo" : "No pudimos traer el campo"}
        mensaje={remoto.mensaje}
        onReintentar={remoto.status === 404 ? undefined : recargar}
      />
    );
  }

  const campo = remoto.data;
  const prom = { primera: promedioDe(campo, "primera"), segunda: promedioDe(campo, "segunda") };
  const sinEpoca: Epoca[] = (["primera", "segunda"] as Epoca[]).filter((e) => !prom[e]);
  const epocaActiva =
    sinEpoca.includes(epoca) && sinEpoca.length < 2
      ? sinEpoca[0] === "primera"
        ? "segunda"
        : "primera"
      : epoca;
  const ejemplo = EJEMPLO_RECOMENDACION;

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link
          href={`/campos/${campo.id}`}
          className="text-sm font-medium text-link hover:underline"
        >
          {campo.nombre}
        </Link>
        <h1 className="mt-2 text-[36px] leading-[42px] font-semibold tracking-[-0.02em]">
          Recomendación
        </h1>
        <dl className="mt-4 grid max-w-[640px] grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm leading-5">
          <dt className="text-ink-muted">Ubicación</dt>
          <dd className="num">
            {fmtCoord(campo.lat)}, {fmtCoord(campo.lon)}
          </dd>
          {(["primera", "segunda"] as Epoca[]).map((e) => (
            <div key={e} className="contents">
              <dt className="text-ink-muted">Rinde de {e}</dt>
              <dd className="num">
                {prom[e]
                  ? `${fmtKgHa(Math.round(prom[e]!.kgHa))} de promedio en ${prom[e]!.n} ${prom[e]!.n === 1 ? "campaña" : "campañas"}`
                  : "Sin rindes cargados"}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <form
        className="flex flex-col gap-6 rounded-lg border border-border bg-surface-100 p-5 sm:p-6"
        onSubmit={(e) => e.preventDefault()}
      >
        <h2 className="text-lg leading-6 font-semibold">Ajustes</h2>
        <div className="flex flex-wrap gap-x-10 gap-y-6">
          <Segmentado
            nombre="epoca"
            leyenda="Época"
            opciones={[
              { valor: "primera", texto: "Primera" },
              { valor: "segunda", texto: "Segunda" },
            ]}
            valor={epocaActiva}
            onChange={setEpoca}
            deshabilitadas={sinEpoca}
          />
          <Segmentado
            nombre="elegir"
            leyenda="Elegir por"
            opciones={ELEGIR}
            valor={ajustes.elegirPor}
            onChange={(v) => setAjustes((a) => ({ ...a, elegirPor: v }))}
          />
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <Field id="campanas" label="Campañas a usar" help="Las más recientes de SoyVAR.">
            <Select
              id="campanas"
              value={ajustes.campanas}
              onChange={(e) =>
                setAjustes((a) => ({ ...a, campanas: Number(e.target.value) as CampanasAUsar }))
              }
            >
              {CAMPANAS.map((n) => (
                <option key={n} value={n}>
                  {n} campañas
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="radio"
              className="flex items-baseline justify-between text-sm leading-5 font-medium"
            >
              Radio de búsqueda
              <output htmlFor="radio" className="num font-medium">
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
              className="mt-3 h-11 w-full cursor-pointer accent-[var(--primary)]"
              aria-describedby="radio-help"
            />
            <span id="radio-help" className="text-[13px] leading-[18px] text-ink-muted">
              Chico deja pocos ensayos; grande mezcla ambientes.
            </span>
          </div>
          <Field
            id="precio"
            label="Precio de la soja, USD/t"
            help="Neto al productor. Arranca con el de cosecha del Ministerio, junio 2026."
          >
            <Input
              id="precio"
              mono
              inputMode="decimal"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm leading-5 font-medium">Grupos de madurez</legend>
          <div className="flex flex-wrap gap-2">
            {GRUPOS.map((gm) => {
              const activo = ajustes.gruposMadurez.includes(gm);
              return (
                <button
                  key={gm}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => toggleGrupo(gm)}
                  className="num inline-flex min-h-10 cursor-pointer items-center rounded-full border border-border-strong px-3.5 text-sm text-ink-muted aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {nombreGrupoCorto(gm)}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-col items-start gap-2 border-t border-border pt-5">
          <Button type="submit" disabled aria-describedby="motor-pendiente">
            Ver recomendación
          </Button>
          <p id="motor-pendiente" className="text-[13px] leading-[18px] text-ink-muted">
            Se habilita cuando estén cargados los ensayos de RECSO. Faltan campañas de SoyVAR para
            armar el modelo.
          </p>
        </div>
      </form>

      <section className="flex flex-col gap-6" aria-labelledby="ejemplo-titulo">
        <div className="flex flex-col gap-3">
          <h2
            id="ejemplo-titulo"
            className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em]"
          >
            Cómo se va a leer el resultado
          </h2>
          <Alert variant="info" title="Esto es un ejemplo, no el resultado de tu campo">
            Son los números de la sección 3.4 del plan: GM IV corto, 15 ensayos de 23/24 y 24/25 con
            todas las fechas mezcladas, y el ambiente fijo en {fmtKgHa(ejemplo.x0.kgHa)}. Los
            ajustes de arriba no lo cambian.
          </Alert>
        </div>

        {ejemplo.grupos.map((g) => (
          <ResultadoGrupoView
            key={g.grupoMadurez}
            grupo={g}
            x0={ejemplo.x0.kgHa}
            elegirPor={ajustes.elegirPor}
          />
        ))}

        <p className="text-xs leading-4 text-ink-muted">
          Fuente: {ejemplo.fuente}. Datos: {ejemplo.versionDatos}. Margen sobre semilla con{" "}
          {PRECIO_EJEMPLO.usdPorT} USD/t ({PRECIO_EJEMPLO.fuente}) y semilla de referencia regional.
          No prometemos rindes: son lo que rindieron estos cultivares en ensayos cercanos.
        </p>
      </section>
    </div>
  );
}
