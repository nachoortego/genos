"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import type { Campo, CampoInput, Epoca, RindeCampo } from "@boilerplate/types";
import {
  campanaAnterior,
  fmtCampana,
  fmtKgHa,
  parseNumero,
  ultimaCampanaCosechada,
} from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldControlProps } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

// Caja de la Argentina continental: RECSO sólo tiene ensayos acá (igual que la API).
const LIMITES = { latMin: -55.1, latMax: -21.7, lonMin: -73.6, lonMax: -53.6 };
const EPOCAS: Epoca[] = ["primera", "segunda"];

type Fila = { campana: string; primera: string; segunda: string };
type Errores = Partial<Record<"nombre" | "lat" | "lon" | "rindes", string>> & {
  celdas?: Set<string>;
};

function filasIniciales(campo?: Campo): Fila[] {
  if (campo?.rindes.length) {
    const campanas = [...new Set(campo.rindes.map((r) => r.campana))].toSorted().toReversed();
    return campanas.map((campana) => {
      const de = (epoca: Epoca) =>
        campo.rindes.find((r) => r.campana === campana && r.epoca === epoca)?.rindeKgHa;
      return {
        campana,
        primera: de("primera")?.toString() ?? "",
        segunda: de("segunda")?.toString() ?? "",
      };
    });
  }
  // Campo nuevo: las 5 últimas campañas cosechadas, vacías.
  const filas: Fila[] = [];
  let campana = ultimaCampanaCosechada(new Date());
  for (let i = 0; i < 5; i++) {
    filas.push({ campana, primera: "", segunda: "" });
    campana = campanaAnterior(campana);
  }
  return filas;
}

function coordATexto(n?: number): string {
  return n === undefined ? "" : String(n).replace(".", ",");
}

// "-33.8912, -60.5731", como lo copia Google Maps.
const PAR_COORDS = /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/;

function validar(
  nombre: string,
  latTxt: string,
  lonTxt: string,
  filas: Fila[],
): { errores: Errores; input?: CampoInput } {
  const errores: Errores = {};
  if (!nombre.trim()) errores.nombre = "Poné un nombre para reconocer el campo.";

  const lat = parseNumero(latTxt);
  if (lat === null) errores.lat = "Escribí la latitud en grados decimales, por ejemplo −33,89.";
  else if (lat < LIMITES.latMin || lat > LIMITES.latMax)
    errores.lat = "La latitud tiene que caer en la Argentina (entre −55,1 y −21,7).";

  const lon = parseNumero(lonTxt);
  if (lon === null) errores.lon = "Escribí la longitud en grados decimales, por ejemplo −60,57.";
  else if (lon < LIMITES.lonMin || lon > LIMITES.lonMax)
    errores.lon = "La longitud tiene que caer en la Argentina (entre −73,6 y −53,6).";

  const rindes: RindeCampo[] = [];
  const celdas = new Set<string>();
  filas.forEach((fila) => {
    for (const epoca of EPOCAS) {
      const txt = fila[epoca].trim();
      if (!txt) continue;
      const n = parseNumero(txt);
      if (n === null || !Number.isInteger(n) || n < 1 || n > 10000) {
        celdas.add(`${fila.campana}-${epoca}`);
      } else {
        rindes.push({ campana: fila.campana, epoca, rindeKgHa: n });
      }
    }
  });
  if (celdas.size) {
    errores.rindes = "Los rindes van en kg/ha, enteros y hasta 10.000. Revisá las celdas marcadas.";
    errores.celdas = celdas;
  } else if (!rindes.length) {
    errores.rindes = "Cargá al menos un rinde: es lo que ubica a tu campo entre los ensayos.";
  }

  if (Object.keys(errores).length) return { errores };
  return { errores, input: { nombre: nombre.trim(), lat: lat!, lon: lon!, rindes } };
}

function promedio(filas: Fila[], epoca: Epoca) {
  const valores = filas
    .map((f) => parseNumero(f[epoca]))
    .filter((n): n is number => n !== null && n >= 1 && n <= 10000);
  if (!valores.length) return null;
  return { kgHa: valores.reduce((s, n) => s + n, 0) / valores.length, n: valores.length };
}

export function CampoForm({
  campo,
  guardando,
  errorServidor,
  onGuardar,
  textoGuardar,
}: {
  campo?: Campo;
  guardando: boolean;
  errorServidor?: string;
  onGuardar: (input: CampoInput) => void;
  textoGuardar: string;
}) {
  const [nombre, setNombre] = useState(campo?.nombre ?? "");
  const [lat, setLat] = useState(coordATexto(campo?.lat));
  const [lon, setLon] = useState(coordATexto(campo?.lon));
  const [filas, setFilas] = useState<Fila[]>(() => filasIniciales(campo));
  const [errores, setErrores] = useState<Errores>({});

  const promedios = useMemo(
    () => ({ primera: promedio(filas, "primera"), segunda: promedio(filas, "segunda") }),
    [filas],
  );

  const onLat = (valor: string) => {
    const par = PAR_COORDS.exec(valor);
    if (par) {
      setLat(par[1].replace(".", ","));
      setLon(par[2].replace(".", ","));
    } else {
      setLat(valor);
    }
  };

  const setCelda = (campana: string, epoca: Epoca, valor: string) =>
    setFilas((fs) => fs.map((f) => (f.campana === campana ? { ...f, [epoca]: valor } : f)));

  const agregarCampana = () =>
    setFilas((fs) => {
      const masVieja = fs.length ? fs[fs.length - 1].campana : ultimaCampanaCosechada(new Date());
      const nueva = fs.length ? campanaAnterior(masVieja) : masVieja;
      return [...fs, { campana: nueva, primera: "", segunda: "" }];
    });

  const agregarMasNueva = () =>
    setFilas((fs) => {
      const inicio = Number(fs[0].campana.slice(0, 4)) + 1;
      const nueva = `${inicio}/${String((inicio + 1) % 100).padStart(2, "0")}`;
      return [{ campana: nueva, primera: "", segunda: "" }, ...fs];
    });

  const quitar = (campana: string) => setFilas((fs) => fs.filter((f) => f.campana !== campana));

  const proximaMasNueva = filas.length
    ? Number(filas[0].campana.slice(0, 4)) + 1 <=
      Number(ultimaCampanaCosechada(new Date()).slice(0, 4))
    : false;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const { errores: nuevos, input } = validar(nombre, lat, lon, filas);
    setErrores(nuevos);
    if (input) onGuardar(input);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-[820px] flex-col gap-6">
      <Card className="enter-glass" style={{ "--i": 1 } as React.CSSProperties}>
        <fieldset className="flex flex-col gap-5">
          <legend className="mb-4 text-xl leading-6 font-bold tracking-[-0.025em]">
            Ubicación
          </legend>
          <Field id="nombre" label="Nombre" error={errores.nombre}>
            <Input
              {...fieldControlProps("nombre", errores.nombre)}
              value={nombre}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => setNombre(e.target.value)}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              id="lat"
              label="Latitud"
              error={errores.lat}
              help="Grados decimales. Podés pegar acá las coordenadas que copia Google Maps."
            >
              <Input
                {...fieldControlProps("lat", errores.lat, true)}
                mono
                inputMode="decimal"
                autoComplete="off"
                value={lat}
                onChange={(e) => onLat(e.target.value)}
              />
            </Field>
            <Field
              id="lon"
              label="Longitud"
              error={errores.lon}
              help="Negativa: al oeste de Greenwich."
            >
              <Input
                {...fieldControlProps("lon", errores.lon, true)}
                mono
                inputMode="decimal"
                autoComplete="off"
                value={lon}
                onChange={(e) => setLon(e.target.value)}
              />
            </Field>
          </div>
        </fieldset>
      </Card>

      <Card className="enter-glass" style={{ "--i": 2 } as React.CSSProperties}>
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-4 text-xl leading-6 font-bold tracking-[-0.025em]">
            Rindes propios de soja
          </legend>
          <p className="-mt-2 max-w-[62ch] text-sm leading-5 text-ink-muted">
            En kg/ha, por campaña y época. Dejá vacías las campañas que no sembraste o que no
            cosechaste: no cuentan.
          </p>

          <div className="pane overflow-x-auto rounded-3xl">
            <table className="w-full border-collapse text-sm leading-5">
              <caption className="sr-only">Rindes por campaña, en kg/ha</caption>
              <thead>
                <tr className="text-left">
                  <th
                    scope="col"
                    className="px-3.5 py-3 text-xs leading-4 font-medium text-ink-muted"
                  >
                    Campaña
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-3 text-xs leading-4 font-medium text-ink-muted"
                  >
                    Primera, kg/ha
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-3 text-xs leading-4 font-medium text-ink-muted"
                  >
                    Segunda, kg/ha
                  </th>
                  <th scope="col" className="w-12">
                    <span className="sr-only">Quitar</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filas.map((fila) => (
                  <tr key={fila.campana} className="enter border-t border-ink/5">
                    <th scope="row" className="num px-3.5 py-2 text-left font-medium">
                      {fmtCampana(fila.campana)}
                    </th>
                    {EPOCAS.map((epoca) => {
                      const id = `rinde-${fila.campana}-${epoca}`;
                      const invalida = errores.celdas?.has(`${fila.campana}-${epoca}`);
                      return (
                        <td key={epoca} className="px-2 py-1.5">
                          <label htmlFor={id} className="sr-only">
                            Rinde de {epoca} en {fila.campana}, kg/ha
                          </label>
                          <Input
                            id={id}
                            mono
                            inputMode="numeric"
                            autoComplete="off"
                            aria-invalid={invalida || undefined}
                            className="h-10 max-w-[10rem] text-right"
                            value={fila[epoca]}
                            onChange={(e) => setCelda(fila.campana, epoca, e.target.value)}
                          />
                        </td>
                      );
                    })}
                    <td className="px-1 py-1.5 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Quitar la campaña ${fila.campana}`}
                        onClick={() => quitar(fila.campana)}
                      >
                        <X strokeWidth={1.75} aria-hidden />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={agregarCampana}>
              <Plus strokeWidth={1.75} aria-hidden />
              Agregar una campaña anterior
            </Button>
            {proximaMasNueva && (
              <Button type="button" variant="ghost" size="sm" onClick={agregarMasNueva}>
                <Plus strokeWidth={1.75} aria-hidden />
                Agregar una campaña más nueva
              </Button>
            )}
          </div>

          {errores.rindes && (
            <p className="text-[13px] leading-[18px] font-medium text-danger">{errores.rindes}</p>
          )}

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm leading-5">
            {EPOCAS.map((epoca) => {
              const p = promedios[epoca];
              return (
                <div key={epoca} className="contents">
                  <dt className="text-ink-muted">Promedio de {epoca}</dt>
                  <dd className="num">
                    {p
                      ? `${fmtKgHa(Math.round(p.kgHa))} en ${p.n} ${p.n === 1 ? "campaña" : "campañas"}`
                      : "Sin datos"}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="text-[13px] leading-[18px] text-ink-muted">
            El promedio es una referencia. Para ubicar tu campo entre los ensayos, Genos compara
            cada campaña con los ensayos cercanos de esa misma campaña.
          </p>
        </fieldset>
      </Card>

      {errorServidor && (
        <Alert variant="danger" title="No se guardó el campo">
          {errorServidor}
        </Alert>
      )}

      <div>
        <Button type="submit" disabled={guardando}>
          {guardando ? "Guardando…" : textoGuardar}
        </Button>
      </div>
    </form>
  );
}
