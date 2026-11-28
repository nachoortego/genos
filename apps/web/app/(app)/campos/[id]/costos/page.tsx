"use client";

import { useState } from "react";
import { Plus, RotateCcw, X } from "lucide-react";
import type { Epoca } from "@boilerplate/types";
import {
  costoSemilla,
  FUENTE_REFERENCIA_REGIONAL,
  kgEquivalentes,
  kgSemillaHa,
  REFERENCIA_REGIONAL_USD_HA,
  type UnidadPrecioSemilla,
} from "@/lib/costos";
import { useCostos } from "@/lib/costos-contexto";
import { fmtDecimal, fmtEntero, parseNumero } from "@/lib/formato";
import { useCampo } from "@/components/campo-contexto";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";

const UNIDADES: { valor: UnidadPrecioSemilla; texto: string }[] = [
  { valor: "usd_bolsa", texto: "USD por bolsa de 800 kg" },
  { valor: "usd_kg", texto: "USD por kg" },
  { valor: "usd_ha", texto: "USD por ha" },
];

/** Campo numérico que guarda el texto mientras se escribe y avisa si no es válido. */
function Numero({
  id,
  label,
  help,
  valor,
  min,
  max,
  onValido,
}: {
  id: string;
  label: string;
  help?: string;
  valor: number;
  min: number;
  max: number;
  onValido: (n: number) => void;
}) {
  const [texto, setTexto] = useState(String(valor).replace(".", ","));
  const n = parseNumero(texto);
  const error =
    n === null || n < min || n > max
      ? `Escribí un número entre ${fmtDecimal(min, min % 1 ? 1 : 0)} y ${fmtEntero(max)}.`
      : undefined;
  return (
    <Field id={id} label={label} help={help} error={error}>
      <Input
        id={id}
        mono
        inputMode="decimal"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : help ? `${id}-help` : undefined}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          const v = parseNumero(e.target.value);
          if (v !== null && v >= min && v <= max) onValido(v);
        }}
      />
    </Field>
  );
}

function Dato({ valor, texto }: { valor: string; texto: string }) {
  return (
    <div className="pane flex flex-col gap-1 rounded-2xl px-4 py-3.5">
      <span className="num text-[26px] leading-8 font-medium tracking-[-0.01em]">{valor}</span>
      <span className="text-sm leading-5 text-ink-muted">{texto}</span>
    </div>
  );
}

export default function CostosPage() {
  const { epoca, recomendacion } = useCampo();
  const { estado, set, restablecer, parametros } = useCostos();
  const [version, setVersion] = useState(0);
  const [nuevo, setNuevo] = useState({
    cultivar: "",
    unidad: "usd_bolsa" as UnidadPrecioSemilla,
    valor: "",
    fuente: "",
  });

  const precio = estado.precioSoja.usdPorT;
  const kgHa = kgSemillaHa(estado.siembra);
  const referencia = (e: Epoca) =>
    costoSemilla("", e, { ...parametros, preciosPorCultivar: {}, tipoSemilla: "fiscalizada" });
  // Los cultivares del resultado con los ajustes actuales, en orden alfabético.
  const cultivares =
    recomendacion.remoto.estado === "ok"
      ? [
          ...new Set(
            recomendacion.remoto.data.grupos.flatMap((g) =>
              [...g.ranking, ...g.datosInsuficientes].map((c) => c.cultivar),
            ),
          ),
        ].toSorted((a, b) => a.localeCompare(b, "es"))
      : [];
  const conPrecio = Object.entries(estado.preciosPorCultivar);
  const valorNuevo = parseNumero(nuevo.valor);
  const nuevoValido =
    nuevo.cultivar !== "" && valorNuevo !== null && valorNuevo > 0 && nuevo.fuente.trim() !== "";

  const agregar = () => {
    if (!nuevoValido) return;
    set((e) => ({
      ...e,
      preciosPorCultivar: {
        ...e.preciosPorCultivar,
        [nuevo.cultivar]: {
          unidad: nuevo.unidad,
          valor: valorNuevo!,
          kgPorBolsa: nuevo.unidad === "usd_bolsa" ? 800 : undefined,
          fuente: nuevo.fuente.trim(),
          fecha: new Date().toISOString().slice(0, 10),
        },
      },
    }));
    setNuevo((n) => ({ ...n, cultivar: "", valor: "" }));
  };

  const quitar = (cultivar: string) =>
    set((e) => {
      const { [cultivar]: _quitado, ...resto } = e.preciosPorCultivar;
      return { ...e, preciosPorCultivar: resto };
    });

  return (
    <div key={version} className="flex flex-col gap-6">
      <p className="enter max-w-[68ch] text-[15px] leading-6 text-ink-muted">
        El margen sobre semilla es rinde esperado por precio, menos lo que cuesta la semilla. Acá
        sólo entra lo que cambia entre cultivares: los costos iguales para todos no cambian cuál
        conviene.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          className="enter-glass flex flex-col gap-5"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          <h2 className="text-xl leading-6 font-bold tracking-[-0.025em]">Precio de la soja</h2>
          <Numero
            id="precio"
            label="Precio neto, USD/t"
            help="Lo que te queda por tonelada: descontá flete, comisión y gastos de cosecha."
            valor={precio}
            min={50}
            max={2000}
            onValido={(v) =>
              set((e) => ({
                ...e,
                precioSoja: {
                  ...e.precioSoja,
                  usdPorT: v,
                  fecha: new Date().toISOString().slice(0, 10),
                },
              }))
            }
          />
          <Field id="precio-fuente" label="De dónde sale">
            <Input
              id="precio-fuente"
              value={estado.precioSoja.fuente}
              onChange={(e) =>
                set((s) => ({ ...s, precioSoja: { ...s.precioSoja, fuente: e.target.value } }))
              }
            />
          </Field>
        </Card>

        <Card
          className="enter-glass flex flex-col gap-5"
          style={{ "--i": 3 } as React.CSSProperties}
        >
          <h2 className="text-xl leading-6 font-bold tracking-[-0.025em]">Semilla</h2>
          <Segmented
            nombre="tipo-semilla"
            leyenda="Tipo"
            opciones={[
              { valor: "fiscalizada", texto: "Fiscalizada" },
              { valor: "uso_propio", texto: "Uso propio" },
            ]}
            valor={estado.tipoSemilla}
            onChange={(v) => set((e) => ({ ...e, tipoSemilla: v }))}
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Numero
              id="plantas"
              label="Plantas/m²"
              valor={estado.siembra.plantasM2}
              min={5}
              max={80}
              onValido={(v) => set((e) => ({ ...e, siembra: { ...e.siembra, plantasM2: v } }))}
            />
            <Numero
              id="pms"
              label="Peso de mil, g"
              valor={estado.siembra.pesoMilSemillasG}
              min={80}
              max={300}
              onValido={(v) =>
                set((e) => ({ ...e, siembra: { ...e.siembra, pesoMilSemillasG: v } }))
              }
            />
            <Numero
              id="logro"
              label="Logro, %"
              valor={estado.siembra.logroPct}
              min={30}
              max={100}
              onValido={(v) => set((e) => ({ ...e, siembra: { ...e.siembra, logroPct: v } }))}
            />
          </div>
          <p className="text-sm leading-5 text-ink-muted">
            Siembra de <span className="num font-medium text-ink">{fmtDecimal(kgHa, 1)} kg/ha</span>
            . La referencia es 28 plantas/m² con 160 g cada mil semillas: 44,8 kg/ha.
          </p>
          {estado.tipoSemilla === "uso_propio" && (
            <Numero
              id="uso-propio"
              label="Costo de la semilla propia, USD/kg"
              help={`Por defecto, el valor del grano: ${fmtDecimal(precio / 1000, 3)} USD/kg. Sumale lo que te cuesta acondicionarla.`}
              valor={parametros.usoPropioUsdKg}
              min={0}
              max={10}
              onValido={(v) => set((e) => ({ ...e, usoPropioUsdKg: v }))}
            />
          )}
        </Card>
      </div>

      <Card className="enter-glass flex flex-col gap-5" style={{ "--i": 4 } as React.CSSProperties}>
        <h2 className="text-xl leading-6 font-bold tracking-[-0.025em]">Cuánto pesa la semilla</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Dato
            valor={`${fmtEntero((100 / 1000) * precio)} USD/ha`}
            texto="Valen 100 kg/ha de soja con este precio."
          />
          <Dato
            valor={`${fmtEntero(referencia(epoca).usdHa)} USD/ha`}
            texto={`Semilla de referencia para ${epoca}, con tu siembra.`}
          />
          <Dato
            valor={`${fmtEntero(kgEquivalentes(referencia(epoca).usdHa, precio))} kg/ha`}
            texto="De soja hacen falta para pagar esa semilla."
          />
        </div>
        <p className="text-[13px] leading-[18px] text-ink-muted">
          Referencia regional: {fmtDecimal(REFERENCIA_REGIONAL_USD_HA.primera, 1)} USD/ha en primera
          y {fmtEntero(REFERENCIA_REGIONAL_USD_HA.segunda)} en segunda, a 44,8 kg/ha (
          {FUENTE_REFERENCIA_REGIONAL}). Si tu siembra pide otros kilos, se ajusta en proporción.
        </p>
      </Card>

      <Card className="enter-glass flex flex-col gap-5" style={{ "--i": 5 } as React.CSSProperties}>
        <div>
          <h2 className="text-xl leading-6 font-bold tracking-[-0.025em]">Precio por cultivar</h2>
          <p className="mt-1.5 max-w-[68ch] text-sm leading-5 text-ink-muted">
            Si cargás el precio de un cultivar, se usa en lugar de la referencia. La lista muestra
            los cultivares del resultado con tus ajustes; la de Campo Simple se suma cuando esté el
            archivo.
          </p>
        </div>

        {conPrecio.length === 0 ? (
          <Alert variant="info">
            Todavía no cargaste precios por cultivar: todos usan la referencia regional.
          </Alert>
        ) : (
          <ul className="flex flex-col gap-2">
            {conPrecio.map(([cultivar, p], i) => (
              <li
                key={cultivar}
                className="pane enter flex items-center justify-between gap-4 rounded-2xl py-2 pr-2 pl-4"
                style={{ "--i": i } as React.CSSProperties}
              >
                <div className="min-w-0">
                  <span className="font-semibold">{cultivar}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {UNIDADES.find((u) => u.valor === p.unidad)?.texto}: {fmtDecimal(p.valor, 2)}.{" "}
                    {p.fuente}, {p.fecha}.
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="num text-sm">
                    {fmtEntero(
                      costoSemilla(cultivar, epoca, { ...parametros, tipoSemilla: "fiscalizada" })
                        .usdHa,
                    )}{" "}
                    USD/ha
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Quitar el precio de ${cultivar}`}
                    onClick={() => quitar(cultivar)}
                  >
                    <X strokeWidth={1.75} aria-hidden />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1.4fr_0.8fr_1.2fr_auto]">
          <Field id="nuevo-cultivar" label="Cultivar">
            <Select
              id="nuevo-cultivar"
              value={nuevo.cultivar}
              onChange={(e) => setNuevo((n) => ({ ...n, cultivar: e.target.value }))}
            >
              <option value="" disabled>
                {cultivares.length ? "Elegí uno" : "Sin cultivares en el resultado"}
              </option>
              {cultivares.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="nuevo-unidad" label="Unidad">
            <Select
              id="nuevo-unidad"
              value={nuevo.unidad}
              onChange={(e) =>
                setNuevo((n) => ({ ...n, unidad: e.target.value as UnidadPrecioSemilla }))
              }
            >
              {UNIDADES.map((u) => (
                <option key={u.valor} value={u.valor}>
                  {u.texto}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="nuevo-valor" label="Precio">
            <Input
              id="nuevo-valor"
              mono
              inputMode="decimal"
              value={nuevo.valor}
              onChange={(e) => setNuevo((n) => ({ ...n, valor: e.target.value }))}
            />
          </Field>
          <Field id="nuevo-fuente" label="Fuente">
            <Input
              id="nuevo-fuente"
              value={nuevo.fuente}
              onChange={(e) => setNuevo((n) => ({ ...n, fuente: e.target.value }))}
            />
          </Field>
          <Button variant="secondary" onClick={agregar} disabled={!nuevoValido}>
            <Plus strokeWidth={1.75} aria-hidden />
            Agregar
          </Button>
        </div>
      </Card>

      <div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            restablecer();
            setVersion((v) => v + 1);
          }}
        >
          <RotateCcw strokeWidth={1.75} aria-hidden />
          Volver a los valores de referencia
        </Button>
      </div>
    </div>
  );
}
