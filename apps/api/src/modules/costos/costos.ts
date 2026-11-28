// Costos y margen sobre semilla. Funciones puras, sin dependencias de Nest.
//
// Copia exacta en apps/web/lib/costos.ts (la web la usa mientras los
// resultados son simulados). Un test de la web falla si difieren: cambiá este
// archivo y copialo: cp apps/api/src/modules/costos/costos.ts apps/web/lib/costos.ts
//
// Margen sobre semilla = rinde esperado (t/ha) × precio neto − costo de semilla
// por ha (docs/contexto-seleccion-genotipo-soja.md, sección 6). Sólo entra lo
// que cambia entre cultivares: los costos fijos por ha no cambian el orden, y
// los que crecen con el rinde (flete, comisión, cosecha a porcentaje) se
// descuentan del precio para llegar al precio neto.

import type { Epoca } from "@boilerplate/types";

export type UnidadPrecioSemilla = "usd_kg" | "usd_bolsa" | "usd_ha";

export type PrecioSemilla = {
  unidad: UnidadPrecioSemilla;
  valor: number;
  /** Sólo para usd_bolsa. El bigbag de Campo Simple es de 800 kg. */
  kgPorBolsa?: number;
  fuente: string;
  /** Fecha de consulta, AAAA-MM-DD. */
  fecha: string;
};

/** Cómo se siembra: de acá salen los kg de semilla por ha. */
export type Siembra = {
  plantasM2: number;
  pesoMilSemillasG: number;
  /** Plantas logradas sobre semillas sembradas, en %. 100 = sin pérdidas. */
  logroPct: number;
};

export type TipoSemilla = "fiscalizada" | "uso_propio";

export type ParametrosCosto = {
  /** Precio neto al productor, USD/t: ya descontados flete, comisión y gastos. */
  precioSoja: { usdPorT: number; fuente: string; fecha: string };
  siembra: Siembra;
  tipoSemilla: TipoSemilla;
  /** Uso propio: costo del grano guardado más acondicionamiento, USD/kg. */
  usoPropioUsdKg: number;
  /** Precio por cultivar, por nombre tal como lo muestra el ranking. */
  preciosPorCultivar: Record<string, PrecioSemilla>;
};

export type FuenteCosto = "cultivar" | "referencia_regional" | "uso_propio";

export type CostoSemilla = {
  usdHa: number;
  kgHa: number;
  fuente: FuenteCosto;
  detalle: string;
};

export type Margen = {
  usdHa: number;
  /** Rango al 80 %: el intervalo del rinde llevado a margen. */
  rango: [number, number] | null;
};

/**
 * Referencia de la v0: 28 plantas/m², 160 g cada mil semillas, sin pérdidas,
 * igual a 44,8 kg/ha (contexto, sección 8.1).
 */
export const SIEMBRA_REFERENCIA: Siembra = { plantasM2: 28, pesoMilSemillasG: 160, logroPct: 100 };
export const KG_HA_REFERENCIA = 44.8;

/**
 * Costo de semilla de referencia por época, USD/ha. Ministerio de Agricultura,
 * Resultados Agrícolas de junio 2026, campaña 2026/27, zona núcleo norte.
 */
export const REFERENCIA_REGIONAL_USD_HA: Record<Epoca, number> = { primera: 59.5, segunda: 68 };
export const FUENTE_REFERENCIA_REGIONAL =
  "Ministerio de Agricultura, Resultados Agrícolas, junio 2026 (zona núcleo norte)";

/** Precio de cosecha del mismo informe, USD/t. Punto de partida editable. */
export const PRECIO_SOJA_REFERENCIA = {
  usdPorT: 327,
  fuente: "Ministerio de Agricultura, Resultados Agrícolas, junio 2026 (precio de cosecha)",
  fecha: "2026-06",
};

/** kg de semilla por ha = plantas/m² × peso de mil semillas (g) ÷ 100 ÷ logro. */
export function kgSemillaHa(s: Siembra): number {
  return (s.plantasM2 * s.pesoMilSemillasG) / 100 / (s.logroPct / 100);
}

/** Costo por ha de un precio de semilla, con los kg que pide la siembra. */
export function costoDePrecio(precio: PrecioSemilla, kgHa: number): number {
  switch (precio.unidad) {
    case "usd_kg":
      return precio.valor * kgHa;
    case "usd_bolsa":
      return (precio.valor / (precio.kgPorBolsa ?? 800)) * kgHa;
    case "usd_ha":
      return precio.valor;
  }
}

/**
 * Costo de semilla de un cultivar. Regla del contexto (sección 6): si hay
 * precio del cultivar se usa; si no, la referencia regional de la época. La
 * referencia está en USD/ha a 44,8 kg/ha: si la siembra pide otros kg, se
 * escala en proporción [default]. Con semilla de uso propio, el costo es el
 * del grano guardado.
 */
export function costoSemilla(cultivar: string, epoca: Epoca, p: ParametrosCosto): CostoSemilla {
  const kgHa = kgSemillaHa(p.siembra);
  if (p.tipoSemilla === "uso_propio") {
    return {
      usdHa: p.usoPropioUsdKg * kgHa,
      kgHa,
      fuente: "uso_propio",
      detalle: "Semilla de uso propio",
    };
  }
  const precio = p.preciosPorCultivar[cultivar];
  if (precio) {
    return {
      usdHa: costoDePrecio(precio, kgHa),
      kgHa,
      fuente: "cultivar",
      detalle: `${precio.fuente}, ${precio.fecha}`,
    };
  }
  return {
    usdHa: REFERENCIA_REGIONAL_USD_HA[epoca] * (kgHa / KG_HA_REFERENCIA),
    kgHa,
    fuente: "referencia_regional",
    detalle: FUENTE_REFERENCIA_REGIONAL,
  };
}

/** Margen sobre semilla, con el rango que sale del intervalo del rinde. */
export function margen(
  rindeKgHa: number,
  intervalo80: [number, number] | null,
  precioUsdT: number,
  costoUsdHa: number,
): Margen {
  const m = (kg: number) => (kg / 1000) * precioUsdT - costoUsdHa;
  return {
    usdHa: m(rindeKgHa),
    rango: intervalo80 ? [m(intervalo80[0]), m(intervalo80[1])] : null,
  };
}

/** kg/ha de soja que pagan una diferencia de costo, para leer el margen en rinde. */
export function kgEquivalentes(usdHa: number, precioUsdT: number): number {
  return (usdHa / precioUsdT) * 1000;
}

/**
 * Cultivares que cambian de puesto al ordenar por margen en lugar de por
 * rinde. Vacío si el orden es el mismo.
 */
export function cambiosDeOrden(
  porRinde: string[],
  margenes: Map<string, number>,
): { cultivar: string; puestoRinde: number; puestoMargen: number }[] {
  const porMargen = porRinde.toSorted((a, b) => (margenes.get(b) ?? 0) - (margenes.get(a) ?? 0));
  return porRinde
    .map((cultivar, i) => ({
      cultivar,
      puestoRinde: i + 1,
      puestoMargen: porMargen.indexOf(cultivar) + 1,
    }))
    .filter((c) => c.puestoRinde !== c.puestoMargen);
}
