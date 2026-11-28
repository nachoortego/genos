import type { ResultadoCultivar, RespuestaRecomendacion } from "@boilerplate/types";

/*
 * EJEMPLO ILUSTRATIVO, no un resultado. El motor todavía no existe: faltan
 * campañas de SoyVAR. Los números de los tres cultivares salen tal cual de
 * docs/plan-v0-seleccion-soja.md, sección 3.4 (GM 4 corto, 15 ensayos de 23/24
 * y 24/25 en 11 localidades, con todas las fechas mezcladas, x₀ = 3.000).
 *
 * Lo que el plan no da y acá se completa a mano, marcado como supuesto:
 * - nLocalidades por cultivar: se toma 11, el total del ejemplo.
 * - indiceRelativoMedio: el plan no lo da (null, la interfaz muestra "—").
 * - ensayos: vacíos; la trazabilidad muestra su estado vacío.
 * - noDistinguibleDelPrimero: sale de comparar los intervalos (los tres se
 *   superponen con el del primero).
 * - Margen: precio de cosecha 327 USD/t del Ministerio (junio 2026) y semilla
 *   de referencia regional de primera, 59,5 USD/ha.
 */

export const PRECIO_EJEMPLO = {
  usdPorT: 327,
  fuente: "Ministerio de Agricultura, informe de junio 2026 (precio de cosecha)",
  fecha: "2026-06",
};
export const SEMILLA_REFERENCIA_USD_HA = 59.5;

function cultivar(
  nombre: string,
  a: number,
  b: number,
  r2: number,
  rinde: number,
  mas_menos: number,
  enLider: number,
): ResultadoCultivar {
  return {
    cultivar: nombre,
    a,
    b,
    r2,
    rindeEsperadoKgHa: rinde,
    intervalo80: [rinde - mas_menos, rinde + mas_menos],
    nEnsayos: 15,
    nCampanas: 2,
    nLocalidades: 11,
    grupoLider: { enLider, conDato: 15 },
    indiceRelativoMedio: null,
    costoSemillaUsdHa: SEMILLA_REFERENCIA_USD_HA,
    fuenteCostoSemilla: "referencia_regional",
    margenUsdHa: (rinde / 1000) * PRECIO_EJEMPLO.usdPorT - SEMILLA_REFERENCIA_USD_HA,
    noDistinguibleDelPrimero: false,
    extrapolacion: false,
    ensayos: [],
  };
}

const ranking = [
  cultivar("DM 40E23 SE", 650, 0.88, 0.94, 3303, 368, 12),
  { ...cultivar("4323 E NS", 586, 0.87, 0.86, 3200, 590, 9), noDistinguibleDelPrimero: true },
  { ...cultivar("LG 4311", -102, 1.02, 0.93, 2953, 457, 9), noDistinguibleDelPrimero: true },
];

export const EJEMPLO_RECOMENDACION: RespuestaRecomendacion = {
  epoca: "primera",
  ajustes: {
    campanas: 5,
    radioKm: 150,
    gruposMadurez: ["4c"],
    elegirPor: "ambos",
  },
  x0: { kgHa: 3000, metodo: "promedio_simple", promedioSimpleKgHa: 3000 },
  grupos: [
    {
      grupoMadurez: "4c",
      estado: "ok",
      nLocalidades: 11,
      nEnsayos: 15,
      ranking,
      datosInsuficientes: [],
      // Con a y b del plan: en 2.550 y en 3.450 kg/ha sigue primero DM 40E23 SE.
      sensibilidad: {
        primeroCambia: false,
        primeroConMenos15: "DM 40E23 SE",
        primeroConMas15: "DM 40E23 SE",
      },
    },
  ],
  avisos: [],
  versionDatos: "ejemplo del plan v0, sección 3.4",
  fuente: "RECSO (INTA–ASA), SoyVAR",
};
