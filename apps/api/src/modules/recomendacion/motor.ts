// Motor de recomendación v0 (docs/plan-v0-seleccion-soja.md, sección 3.2).
// Funciones puras y deterministas: la misma entrada da la misma salida. No
// toca la base ni servicios externos; el servicio le pasa los ensayos ya leídos.
//
// Regresión de Finlay–Wilkinson por cultivar: rinde = a + b × media del ensayo,
// con mínimos cuadrados sobre sus ensayos elegibles, evaluada en el ambiente
// del campo (x₀). Todos los números se pueden rastrear hasta los ensayos que
// devuelve cada cultivar.

import type {
  AjustesRecomendacion,
  EnsayoTraza,
  Epoca,
  GrupoMadurez,
  RespuestaRecomendacion,
  ResultadoCultivar,
  ResultadoGrupo,
} from "@boilerplate/types";

export interface ResultadoMotor {
  clave: string;
  cultivar: string;
  rindeKgHa: number;
  sig: "+" | "a" | null;
}

/** Un ensayo válido, con las coordenadas de su localidad. */
export interface EnsayoMotor {
  codigo: string;
  campana: string;
  localidad: string;
  /** "alta", "media" o "baja" (geocodificación). */
  confianzaUbicacion: string | null;
  lat: number;
  lon: number;
  grupoMadurez: string;
  epoca: Epoca;
  mediaKgHa: number;
  fechaInferida: boolean;
  resultados: ResultadoMotor[];
}

export interface CampoMotor {
  lat: number;
  lon: number;
  rindes: { campana: string; epoca: Epoca; rindeKgHa: number }[];
}

export interface EntradaMotor {
  campo: CampoMotor;
  epoca: Epoca;
  ajustes: AjustesRecomendacion;
  precioUsdT: number;
  ensayos: EnsayoMotor[];
  versionDatos: string;
}

// Mínimos del plan para entrar al ranking.
export const MIN_ENSAYOS = 5;
export const MIN_CAMPANAS = 2;
export const MIN_LOCALIDADES = 3;
/** Con menos ensayos no se calcula la recta. */
export const MIN_ENSAYOS_RECTA = 3;

// Costo de semilla de referencia regional (USD/ha). No hay precios por cultivar
// en la v0: el margen ordena igual que el rinde y sirve para leer el resultado.
export const COSTO_SEMILLA_USD_HA: Record<Epoca, number> = { primera: 59.5, segunda: 68 };

export const FUENTE = "RECSO (INTA–ASA), SoyVAR";

// ---------------------------------------------------------------------------
// Cálculo
// ---------------------------------------------------------------------------

export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// t de Student al 0,90 (intervalo de predicción al 80 %), por grados de libertad.
const T90 = [
  3.078, 1.886, 1.638, 1.533, 1.476, 1.44, 1.415, 1.397, 1.383, 1.372, 1.363, 1.356, 1.35, 1.345,
  1.341, 1.337, 1.333, 1.33, 1.328, 1.325, 1.323, 1.321, 1.319, 1.318, 1.316, 1.315, 1.314, 1.313,
  1.311, 1.31,
];
export function t90(gl: number): number {
  if (gl < 1) throw new Error("Hacen falta al menos 3 puntos para el intervalo.");
  if (gl <= 30) return T90[gl - 1];
  if (gl <= 40) return 1.303;
  if (gl <= 60) return 1.296;
  if (gl <= 120) return 1.289;
  return 1.282;
}

export interface Ajuste {
  a: number;
  b: number;
  r2: number;
  y0: number;
  intervalo: [number, number];
}

/**
 * Mínimos cuadrados de y = a + b·x, con R² e intervalo de predicción al 80 %
 * en x0. null si hay menos de 3 puntos o todas las x son iguales.
 */
export function ajustar(xs: number[], ys: number[], x0: number): Ajuste | null {
  const n = xs.length;
  if (n < MIN_ENSAYOS_RECTA) return null;
  const xm = xs.reduce((s, x) => s + x, 0) / n;
  const ym = ys.reduce((s, y) => s + y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - xm) ** 2;
    sxy += (xs[i] - xm) * (ys[i] - ym);
    syy += (ys[i] - ym) ** 2;
  }
  if (sxx === 0) return null;
  const b = sxy / sxx;
  const a = ym - b * xm;
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (ys[i] - a - b * xs[i]) ** 2;
  const s = Math.sqrt(sse / (n - 2));
  const y0 = a + b * x0;
  const se = s * Math.sqrt(1 + 1 / n + (x0 - xm) ** 2 / sxx);
  const t = t90(n - 2);
  return { a, b, r2: syy > 0 ? 1 - sse / syy : 1, y0, intervalo: [y0 - t * se, y0 + t * se] };
}

function mediana(v: number[]): number {
  const o = v.toSorted((p, q) => p - q);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

const promedio = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/**
 * Últimas N campañas **con ensayos** (decisión del 28/11/2026): no las últimas N
 * del calendario. Devuelve las campañas, de la más nueva a la más vieja.
 */
export function ultimasCampanas(ensayos: { campana: string }[], n: number): string[] {
  return [...new Set(ensayos.map((e) => e.campana))]
    .toSorted((p, q) => q.localeCompare(p))
    .slice(0, n);
}

type Cercano = EnsayoMotor & { km: number };

/**
 * Ambiente del campo (x₀), plan sección 3.2 paso 3. Para cada campaña con rinde
 * del campo y ensayos cercanos, r_c = rinde / media de las medias de esa campaña;
 * x₀ = mediana(r_c) × media de las medias de todos los ensayos cercanos. Sin
 * campañas en común, el promedio simple de los rindes del campo.
 */
export function ambienteDelCampo(
  rs: { campana: string; rindeKgHa: number }[],
  cercanos: { campana: string; mediaKgHa: number }[],
): RespuestaRecomendacion["x0"] | null {
  if (!rs.length) return null;
  const simple = promedio(rs.map((r) => r.rindeKgHa));
  const porCampana = new Map<string, number[]>();
  for (const e of cercanos) {
    const l = porCampana.get(e.campana) ?? [];
    l.push(e.mediaKgHa);
    porCampana.set(e.campana, l);
  }
  const ratios = rs
    .filter((r) => porCampana.has(r.campana))
    .map((r) => r.rindeKgHa / promedio(porCampana.get(r.campana)!));
  if (!ratios.length || !cercanos.length) {
    return { kgHa: simple, metodo: "promedio_simple", promedioSimpleKgHa: simple };
  }
  return {
    kgHa: mediana(ratios) * promedio(cercanos.map((e) => e.mediaKgHa)),
    metodo: "emparejado_por_campana",
    promedioSimpleKgHa: simple,
  };
}

type Interno = ResultadoCultivar & { suficiente: boolean };

function grupo(
  gm: GrupoMadurez,
  cercanosEpoca: Cercano[],
  ajustes: AjustesRecomendacion,
  x0: number,
  epoca: Epoca,
  precio: number,
): ResultadoGrupo & { campanasUsadas: string[] } {
  const delGm = cercanosEpoca.filter((e) => e.grupoMadurez === gm);
  const campanas = ultimasCampanas(delGm, ajustes.campanas);
  const elegibles = delGm.filter((e) => campanas.includes(e.campana));
  const nLocalidades = new Set(elegibles.map((e) => e.localidad)).size;
  const vacio = {
    grupoMadurez: gm,
    nLocalidades,
    nEnsayos: elegibles.length,
    rangoMediasKgHa: null,
    ranking: [],
    datosInsuficientes: [],
    sensibilidad: { primeroCambia: false, primeroConMenos15: "", primeroConMas15: "" },
    campanasUsadas: campanas,
  };
  if (!elegibles.length) return { ...vacio, estado: "sin_ensayos" };
  if (nLocalidades < MIN_LOCALIDADES) return { ...vacio, estado: "pocas_localidades" };

  const medias = elegibles.map((e) => e.mediaKgHa);
  const porCultivar = new Map<string, { e: Cercano; r: ResultadoMotor }[]>();
  for (const e of elegibles) {
    for (const r of e.resultados) {
      const l = porCultivar.get(r.clave) ?? [];
      l.push({ e, r });
      porCultivar.set(r.clave, l);
    }
  }
  // Default del plan: un ensayo sin ninguna "a" no tiene dato de significancia.
  const conSig = new Set(
    elegibles.filter((e) => e.resultados.some((r) => r.sig === "a")).map((e) => e.codigo),
  );

  const costo = COSTO_SEMILLA_USD_HA[epoca];
  const resultados: Interno[] = [];
  for (const obs of porCultivar.values()) {
    const xs = obs.map((o) => o.e.mediaKgHa);
    const ys = obs.map((o) => o.r.rindeKgHa);
    const nCampanas = new Set(obs.map((o) => o.e.campana)).size;
    const ajuste = ajustar(xs, ys, x0);
    const conDato = obs.filter((o) => conSig.has(o.e.codigo));
    const ensayos: EnsayoTraza[] = obs
      .map((o) => ({
        codigo: o.e.codigo,
        campana: o.e.campana,
        localidad: o.e.localidad,
        distanciaKm: Math.round(o.e.km),
        rindeKgHa: o.r.rindeKgHa,
        mediaKgHa: o.e.mediaKgHa,
        sig: o.r.sig,
        fechaInferida: o.e.fechaInferida,
      }))
      .toSorted(
        (p, q) =>
          q.campana.localeCompare(p.campana) ||
          p.distanciaKm - q.distanciaKm ||
          p.codigo.localeCompare(q.codigo),
      );
    resultados.push({
      // El nombre más reciente con que se publicó.
      cultivar: obs.toSorted((p, q) => q.e.campana.localeCompare(p.e.campana))[0].r.cultivar,
      a: ajuste ? ajuste.a : null,
      b: ajuste ? ajuste.b : null,
      r2: ajuste ? ajuste.r2 : null,
      rindeEsperadoKgHa: ajuste ? Math.round(ajuste.y0) : null,
      intervalo80: ajuste
        ? [Math.round(ajuste.intervalo[0]), Math.round(ajuste.intervalo[1])]
        : null,
      nEnsayos: obs.length,
      nCampanas,
      nLocalidades: new Set(obs.map((o) => o.e.localidad)).size,
      grupoLider: {
        enLider: conDato.filter((o) => o.r.sig !== null).length,
        conDato: conDato.length,
      },
      indiceRelativoMedio: promedio(obs.map((o) => (o.r.rindeKgHa / o.e.mediaKgHa) * 100)),
      costoSemillaUsdHa: costo,
      fuenteCostoSemilla: "referencia_regional",
      margenUsdHa: ajuste ? (ajuste.y0 / 1000) * precio - costo : null,
      noDistinguibleDelPrimero: false,
      extrapolacion: x0 < Math.min(...xs) || x0 > Math.max(...xs),
      ensayos,
      suficiente: !!ajuste && obs.length >= MIN_ENSAYOS && nCampanas >= MIN_CAMPANAS,
    });
  }

  const sinMarca = ({ suficiente: _s, ...r }: Interno): ResultadoCultivar => r;
  const valor = (r: ResultadoCultivar) =>
    ajustes.elegirPor === "margen" ? (r.margenUsdHa ?? 0) : (r.rindeEsperadoKgHa ?? 0);
  const ranking = resultados
    .filter((r) => r.suficiente)
    .toSorted((p, q) => valor(q) - valor(p) || p.cultivar.localeCompare(q.cultivar))
    .map(sinMarca);
  const primero = ranking[0];
  for (const r of ranking.slice(1)) {
    r.noDistinguibleDelPrimero = !!(
      r.intervalo80 &&
      primero.intervalo80 &&
      r.intervalo80[1] >= primero.intervalo80[0]
    );
  }
  const mejorEn = (x: number) =>
    ranking.toSorted((p, q) => q.a! + q.b! * x - (p.a! + p.b! * x))[0]?.cultivar ?? "";
  const menos = mejorEn(x0 * 0.85);
  const mas = mejorEn(x0 * 1.15);

  return {
    grupoMadurez: gm,
    estado: "ok",
    nLocalidades,
    nEnsayos: elegibles.length,
    rangoMediasKgHa: [Math.min(...medias), Math.max(...medias)],
    ranking,
    datosInsuficientes: resultados
      .filter((r) => !r.suficiente)
      .toSorted((p, q) => q.nEnsayos - p.nEnsayos || p.cultivar.localeCompare(q.cultivar))
      .map(sinMarca),
    sensibilidad: {
      primeroCambia: !!primero && (menos !== primero.cultivar || mas !== primero.cultivar),
      primeroConMenos15: menos,
      primeroConMas15: mas,
    },
    campanasUsadas: campanas,
  };
}

/** Recomendación para un campo. null si el campo no tiene rindes de esa época. */
export function recomendar(entrada: EntradaMotor): RespuestaRecomendacion | null {
  const { campo, epoca, ajustes, precioUsdT } = entrada;
  const rindes = campo.rindes.filter((r) => r.epoca === epoca);
  if (!rindes.length) return null;

  const cercanos: Cercano[] = entrada.ensayos
    .filter((e) => e.epoca === epoca)
    .map((e) => ({ ...e, km: distanciaKm(campo.lat, campo.lon, e.lat, e.lon) }))
    .filter((e) => e.km <= ajustes.radioKm);

  // x₀ con los ensayos cercanos de los GM pedidos, en las campañas que usa algún GM.
  const pedidos = cercanos.filter((e) =>
    ajustes.gruposMadurez.includes(e.grupoMadurez as GrupoMadurez),
  );
  const campanasX0 = new Set(
    ajustes.gruposMadurez.flatMap((gm) =>
      ultimasCampanas(
        pedidos.filter((e) => e.grupoMadurez === gm),
        ajustes.campanas,
      ),
    ),
  );
  const crudo = ambienteDelCampo(
    rindes,
    pedidos.filter((e) => campanasX0.has(e.campana)),
  )!;
  // Se calcula con el x₀ redondeado que se muestra, para que cada número cierre.
  const x0 = {
    kgHa: Math.round(crudo.kgHa),
    metodo: crudo.metodo,
    promedioSimpleKgHa: Math.round(crudo.promedioSimpleKgHa),
  };

  const grupos = ajustes.gruposMadurez.map((gm) =>
    grupo(gm, cercanos, ajustes, x0.kgHa, epoca, precioUsdT),
  );

  const avisos: string[] = [];
  if (rindes.length === 1) {
    avisos.push(
      `Tu campo tiene un solo rinde de ${epoca}: el ambiente queda ubicado con poca base. Cargá más campañas si las tenés.`,
    );
  }
  if (x0.metodo === "promedio_simple" && pedidos.length) {
    avisos.push(
      "Ninguna campaña de tus rindes coincide con los ensayos cercanos: el ambiente es el promedio simple de tus rindes y mezcla años buenos y malos.",
    );
  }
  if (epoca === "segunda") {
    avisos.push(
      "Los ensayos de segunda fecha pueden incluir primeras tardías, no sólo soja de segunda.",
    );
  }
  for (const g of grupos) {
    const reciente = g.campanasUsadas[0];
    if (g.estado === "ok" && reciente && reciente < "2023/24") {
      avisos.push(
        `GM ${g.grupoMadurez}: los ensayos cercanos más recientes son de ${reciente}. Se usaron ${g.campanasUsadas.toReversed().join(", ")}.`,
      );
    }
  }
  const usados = grupos
    .flatMap((g) => [...g.ranking, ...g.datosInsuficientes])
    .flatMap((r) => r.ensayos);
  const dudosas = new Set(
    cercanos
      .filter((e) => e.confianzaUbicacion !== "alta" && usados.some((u) => u.codigo === e.codigo))
      .map((e) => e.localidad),
  );
  if (dudosas.size) {
    avisos.push(
      `La ubicación de ${[...dudosas].toSorted().join(", ")} es aproximada: la distancia a esos ensayos puede no ser exacta.`,
    );
  }

  return {
    epoca,
    ajustes,
    x0,
    grupos,
    avisos,
    campanasDisponibles: ultimasCampanas(
      entrada.ensayos.filter((e) => e.epoca === epoca),
      Infinity,
    ),
    versionDatos: entrada.versionDatos,
    fuente: FUENTE,
  };
}
