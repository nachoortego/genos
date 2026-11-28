"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import type {
  AvisoExtraccion,
  BorradorCampo,
  Campo,
  CampoInput,
  Epoca,
  RindeCampo,
} from "@boilerplate/types";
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
import { cn } from "cn";
import { dentroDeLaRegion, REGION_NOMBRE } from "@/lib/region";

const EPOCAS: Epoca[] = ["primera", "segunda"];

type Fila = { campana: string; primera: string; segunda: string };
type Errores = Partial<Record<"nombre" | "lat" | "lon" | "rindes", string>> & {
  celdas?: Set<string>;
};

function filasIniciales(campo?: Pick<Campo, "rindes"> | BorradorCampo): Fila[] {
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

function coordATexto(n?: number | null): string {
  return n === undefined || n === null ? "" : String(n).replace(".", ",");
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

  const lon = parseNumero(lonTxt);
  if (lon === null) errores.lon = "Escribí la longitud en grados decimales, por ejemplo −60,57.";

  // La v0 trabaja sólo con Santa Fe y Buenos Aires (contorno en lib/region.ts, igual que la API).
  if (lat !== null && lon !== null && !dentroDeLaRegion(lat, lon))
    errores.lat = `Por ahora Genos trabaja con campos de ${REGION_NOMBRE}: esas coordenadas caen afuera.`;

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

/** Avisos que no se ven en una celda: datos que no se cargaron y dudas generales. */
const NO_CARGADOS = new Set([
  "campana_ambigua",
  "epoca_faltante",
  "descartado",
  "coordenadas_fuera",
]);

/** Ayuda de un Field: el aviso de la carga asistida, si hay, en lugar del texto normal. */
function ayudaConAviso(lista: AvisoExtraccion[], normal: string) {
  if (!lista.length) return normal;
  return <span className="font-medium text-warning">{lista.map((a) => a.mensaje).join(" ")}</span>;
}

export function CampoForm({
  campo,
  inicial,
  avisos = [],
  guardando,
  errorServidor,
  onGuardar,
  textoGuardar,
}: {
  campo?: Campo;
  /** Borrador de la carga asistida. Para precargar, remontá el formulario con otro `key`. */
  inicial?: BorradorCampo;
  avisos?: AvisoExtraccion[];
  guardando: boolean;
  errorServidor?: string;
  onGuardar: (input: CampoInput) => void;
  textoGuardar: string;
}) {
  const desde = campo ?? inicial;
  const [nombre, setNombre] = useState(desde?.nombre ?? "");
  const [lat, setLat] = useState(coordATexto(desde?.lat));
  const [lon, setLon] = useState(coordATexto(desde?.lon));
  const [filas, setFilas] = useState<Fila[]>(() => filasIniciales(desde));
  const [errores, setErrores] = useState<Errores>({});
  // Celdas y campos que el usuario ya tocó: sus avisos dejan de mostrarse.
  const [editados, setEditados] = useState<Set<string>>(() => new Set());
  const editar = (clave: string) => setEditados((s) => (s.has(clave) ? s : new Set(s).add(clave)));

  const avisosNoCargados = avisos.filter((a) => a.dato === "general" || NO_CARGADOS.has(a.codigo));
  const avisosDe = (dato: "nombre" | "coordenadas") =>
    editados.has(dato) ? [] : avisos.filter((a) => a.dato === dato && !NO_CARGADOS.has(a.codigo));
  const avisosDeCelda = avisos.filter(
    (a) =>
      a.dato === "rinde" &&
      !NO_CARGADOS.has(a.codigo) &&
      a.campana &&
      a.epoca &&
      !editados.has(`${a.campana}-${a.epoca}`),
  );
  const celdaConAviso = new Set(avisosDeCelda.map((a) => `${a.campana}-${a.epoca}`));

  const promedios = useMemo(
    () => ({ primera: promedio(filas, "primera"), segunda: promedio(filas, "segunda") }),
    [filas],
  );

  const onLat = (valor: string) => {
    editar("coordenadas");
    const par = PAR_COORDS.exec(valor);
    if (par) {
      setLat(par[1].replace(".", ","));
      setLon(par[2].replace(".", ","));
    } else {
      setLat(valor);
    }
  };

  const setCelda = (campana: string, epoca: Epoca, valor: string) => {
    editar(`${campana}-${epoca}`);
    setFilas((fs) => fs.map((f) => (f.campana === campana ? { ...f, [epoca]: valor } : f)));
  };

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
      {avisosNoCargados.length > 0 && (
        <Alert variant="warning" title="Esto no lo cargamos: completalo a mano si corresponde">
          <ul className="mt-1 list-disc pl-5">
            {avisosNoCargados.map((a, i) => (
              <li key={i}>{a.mensaje}</li>
            ))}
          </ul>
        </Alert>
      )}
      <Card className="enter-glass" style={{ "--i": 1 } as React.CSSProperties}>
        <fieldset className="flex flex-col gap-5">
          <legend className="mb-4 text-xl leading-6 font-bold tracking-[-0.025em]">
            Ubicación
          </legend>
          <Field
            id="nombre"
            label="Nombre"
            error={errores.nombre}
            help={avisosDe("nombre").length ? ayudaConAviso(avisosDe("nombre"), "") : undefined}
          >
            <Input
              {...fieldControlProps("nombre", errores.nombre, avisosDe("nombre").length > 0)}
              value={nombre}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => {
                editar("nombre");
                setNombre(e.target.value);
              }}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              id="lat"
              label="Latitud"
              error={errores.lat}
              help={ayudaConAviso(
                avisosDe("coordenadas"),
                "Grados decimales. Podés pegar acá las coordenadas que copia Google Maps.",
              )}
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
                onChange={(e) => {
                  editar("coordenadas");
                  setLon(e.target.value);
                }}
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
                      const conAviso = !invalida && celdaConAviso.has(`${fila.campana}-${epoca}`);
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
                            className={cn(
                              "h-10 max-w-[10rem] text-right",
                              conAviso && "ring-2 ring-warning/60",
                            )}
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

          {avisosDeCelda.length > 0 && (
            <ul className="flex flex-col gap-1 text-[13px] leading-[18px] text-ink">
              {avisosDeCelda.map((a, i) => (
                <li key={i} className="flex gap-2">
                  <span className="num shrink-0 font-medium text-warning">
                    {fmtCampana(a.campana!)} · {a.epoca}
                  </span>
                  <span>{a.mensaje}</span>
                </li>
              ))}
            </ul>
          )}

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
