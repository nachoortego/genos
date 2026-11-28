import type {
  AjustesRecomendacion,
  Campo,
  EnsayoTraza,
  Epoca,
  GrupoMadurez,
  RespuestaRecomendacion,
  ResultadoCultivar,
  ResultadoGrupo,
} from "@boilerplate/types";

/*
 * RESULTADOS SIMULADOS. Todavía no hay ensayos de RECSO cargados (faltan
 * campañas de SoyVAR), así que esto inventa ensayos de forma determinista para
 * que la interfaz se pueda recorrer de punta a punta:
 *
 * - Las localidades son lugares reales donde RECSO tiene ensayos, con
 *   coordenadas aproximadas. Los ensayos, los rindes y las medias son inventados.
 * - Los cultivares tienen nombres inventados, para no atribuirle números falsos a
 *   ninguna variedad real.
 * - Sobre esos ensayos sí se calcula la recta de cada cultivar como pide el plan
 *   (sección 3.2), para que cada número cierre con los ensayos que muestra la
 *   trazabilidad. No es el motor: el motor real va en la API.
 */

// ---------------------------------------------------------------------------
// Azar determinista
// ---------------------------------------------------------------------------

function hash(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: el mismo texto da siempre la misma secuencia. */
function azar(semilla: string): () => number {
  let a = hash(semilla);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normal(r: () => number): number {
  const u = Math.max(r(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

// ---------------------------------------------------------------------------
// Datos de base
// ---------------------------------------------------------------------------

type Localidad = { nombre: string; cod: string; lat: number; lon: number };

// Localidades con ensayos de RECSO. Coordenadas aproximadas.
export const LOCALIDADES: Localidad[] = [
  { nombre: "Pergamino", cod: "PER", lat: -33.89, lon: -60.57 },
  { nombre: "Rojas", cod: "ROJ", lat: -34.2, lon: -60.73 },
  { nombre: "Junín", cod: "JUN", lat: -34.59, lon: -60.95 },
  { nombre: "Salto", cod: "SAL", lat: -34.29, lon: -60.25 },
  { nombre: "Arroyo Dulce", cod: "ADu", lat: -34.1, lon: -60.4 },
  { nombre: "Chacabuco", cod: "CHA", lat: -34.64, lon: -60.47 },
  { nombre: "Carmen de Areco", cod: "CdA", lat: -34.38, lon: -59.82 },
  { nombre: "San Antonio de Areco", cod: "SAA", lat: -34.25, lon: -59.47 },
  { nombre: "Bragado", cod: "BRA", lat: -35.12, lon: -60.49 },
  { nombre: "9 de Julio", cod: "NdJ", lat: -35.44, lon: -60.88 },
  { nombre: "Bolívar", cod: "BOL", lat: -36.23, lon: -61.11 },
  { nombre: "General Villegas", cod: "GVi", lat: -35.03, lon: -63.01 },
  { nombre: "Venado Tuerto", cod: "VT", lat: -33.75, lon: -61.97 },
  { nombre: "Casilda", cod: "CAS", lat: -33.04, lon: -61.17 },
  { nombre: "Oliveros", cod: "OLI", lat: -32.57, lon: -60.85 },
  { nombre: "Marcos Juárez", cod: "MJ", lat: -32.7, lon: -62.1 },
  { nombre: "Monte Buey", cod: "MBY", lat: -32.92, lon: -62.46 },
  { nombre: "Justiniano Posse", cod: "JPo", lat: -32.88, lon: -62.68 },
  { nombre: "Villa María", cod: "VMa", lat: -32.41, lon: -63.24 },
  { nombre: "La Carlota", cod: "LCa", lat: -33.42, lon: -63.3 },
  { nombre: "Río Cuarto", cod: "RCu", lat: -33.13, lon: -64.35 },
  { nombre: "Adelia María", cod: "AdM", lat: -33.63, lon: -64.02 },
  { nombre: "Berrotarán", cod: "BER", lat: -32.45, lon: -64.39 },
  { nombre: "Laboulaye", cod: "LAB", lat: -34.13, lon: -63.39 },
  { nombre: "Huinca Renancó", cod: "HRC", lat: -34.84, lon: -64.37 },
  { nombre: "Manfredi", cod: "MAN", lat: -31.84, lon: -63.75 },
  { nombre: "Rafaela", cod: "RAF", lat: -31.25, lon: -61.49 },
  { nombre: "Paraná", cod: "PAR", lat: -31.73, lon: -60.53 },
  { nombre: "Sáenz Peña", cod: "SPe", lat: -26.79, lon: -60.44 },
  { nombre: "Metán", cod: "MET", lat: -25.5, lon: -64.97 },
];

/** Últimas 15 campañas, de la más vieja a la más nueva. */
export const CAMPANAS: string[] = Array.from({ length: 15 }, (_, i) => {
  const inicio = 2011 + i;
  return `${inicio}/${String((inicio + 1) % 100).padStart(2, "0")}`;
});

// Años marcados (sequías de 17/18 y 22/23). El resto, un poco de ruido.
const EFECTO_CAMPANA: Record<string, number> = {
  "2017/18": -1100,
  "2022/23": -1500,
  "2018/19": 350,
  "2020/21": -350,
  "2024/25": 250,
};

const MARCAS = ["Aurora", "Pampa", "Surco", "Nativa", "Delta", "Linaje", "Horizonte"];
const SUFIJOS = ["", " STS", " E", " SE", " RR"];

type CultivarSim = {
  nombre: string;
  b: number;
  merito: number;
  desde: number;
  hasta: number;
};

const GM_NUM: Record<GrupoMadurez, number> = {
  "3c": 3,
  "3L": 3.5,
  "4c": 4,
  "4L": 4.5,
  "5c": 5,
  "5L": 5.5,
  "6c": 6,
  "6L": 6.5,
  "7-8": 7.5,
};

function cultivares(gm: GrupoMadurez): CultivarSim[] {
  const r = azar(`cultivares|${gm}`);
  return Array.from({ length: 9 }, (_, i) => {
    const nuevo = i >= 6; // los últimos tres son recientes: pocos ensayos
    const desde = nuevo ? 12 + Math.floor(r() * 3) : Math.floor(r() * 7);
    const hasta = !nuevo && r() < 0.25 ? desde + 4 + Math.floor(r() * 3) : 14;
    const numero = `${gm[0]}${Math.floor(r() * 9)}${Math.floor(r() * 9)}`;
    return {
      nombre: `${MARCAS[i % MARCAS.length]} ${numero}${gm[1] === "L" ? "L" : ""}${SUFIJOS[Math.floor(r() * SUFIJOS.length)]}`,
      b: 0.82 + r() * 0.36,
      merito: normal(r) * 140 + (nuevo ? 90 : 0),
      desde,
      hasta,
    };
  });
}

/** Nombres de los cultivares simulados de esos grupos, para cargarles precio. */
export function cultivaresSimulados(gms: GrupoMadurez[]): string[] {
  return gms.flatMap((gm) => cultivares(gm).map((c) => c.nombre));
}

type EnsayoSim = {
  codigo: string;
  campana: number;
  loc: Localidad;
  media: number;
  entradas: { cultivar: string; rinde: number; sig: "+" | "a" | null }[];
};

const cache = new Map<string, EnsayoSim[]>();

function ensayos(gm: GrupoMadurez, epoca: Epoca): EnsayoSim[] {
  const clave = `${gm}|${epoca}`;
  const hit = cache.get(clave);
  if (hit) return hit;
  const cs = cultivares(gm);
  const out: EnsayoSim[] = [];
  for (const loc of LOCALIDADES) {
    const rl = azar(`loc|${loc.cod}`);
    const nucleo = loc.lat < -32.5 && loc.lat > -34.7 && loc.lon > -62.2 ? 350 : 0;
    const base = 3150 + (rl() - 0.5) * 900 + nucleo;
    // GM que mejor se adapta según la latitud: más largo hacia el norte.
    const ideal = 4.4 + (loc.lat + 33) * 0.42;
    const afinidad = Math.max(0, 1 - Math.abs(GM_NUM[gm] - ideal) / 1.7);
    CAMPANAS.forEach((campana, ci) => {
      const r = azar(`ensayo|${loc.cod}|${campana}|${gm}|${epoca}`);
      const prob = afinidad * (epoca === "primera" ? 0.92 : 0.6);
      if (r() > prob) return;
      const efecto = EFECTO_CAMPANA[campana] ?? (azar(`anio|${campana}`)() - 0.5) * 500;
      let ambiente = base + efecto + normal(r) * 260;
      if (epoca === "segunda") ambiente *= 0.74;
      const entradas = cs
        .filter((c) => ci >= c.desde && ci <= c.hasta && r() < 0.88)
        .map((c) => ({
          cultivar: c.nombre,
          rinde: Math.max(
            400,
            Math.round((1 - c.b) * 3300 + c.merito + c.b * ambiente + normal(r) * 170),
          ),
          sig: null as "+" | "a" | null,
        }));
      if (entradas.length < 4) return;
      const media = Math.round(entradas.reduce((s, e) => s + e.rinde, 0) / entradas.length);
      const max = Math.max(...entradas.map((e) => e.rinde));
      for (const e of entradas) {
        e.sig = e.rinde === max ? "+" : max - e.rinde <= media * 0.08 ? "a" : null;
      }
      const anio = String((2012 + ci) % 100).padStart(2, "0");
      out.push({
        codigo: `${anio}${loc.cod}${gm}${epoca === "primera" ? 1 : 2}`,
        campana: ci,
        loc,
        media,
        entradas,
      });
    });
  }
  cache.set(clave, out);
  return out;
}

// ---------------------------------------------------------------------------
// Cálculo (plan, sección 3.2) sobre los ensayos simulados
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
  if (gl <= 30) return T90[gl - 1];
  if (gl <= 40) return 1.303;
  if (gl <= 60) return 1.296;
  if (gl <= 120) return 1.289;
  return 1.282;
}

/** Mínimos cuadrados de y = a + b·x, con R² e intervalo de predicción al 80 % en x0. */
export function ajustar(xs: number[], ys: number[], x0: number) {
  const n = xs.length;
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
  const b = sxy / sxx;
  const a = ym - b * xm;
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (ys[i] - a - b * xs[i]) ** 2;
  const s = Math.sqrt(sse / (n - 2));
  const y0 = a + b * x0;
  const se = s * Math.sqrt(1 + 1 / n + (x0 - xm) ** 2 / sxx);
  const t = t90(n - 2);
  return {
    a,
    b,
    r2: syy > 0 ? 1 - sse / syy : 1,
    y0,
    intervalo: [y0 - t * se, y0 + t * se] as [number, number],
  };
}

export const COSTO_SEMILLA_USD_HA: Record<Epoca, number> = { primera: 59.5, segunda: 68 };

function promedioCampo(campo: Campo, epoca: Epoca): number | null {
  const rs = campo.rindes.filter((r) => r.epoca === epoca);
  return rs.length ? rs.reduce((s, r) => s + r.rindeKgHa, 0) / rs.length : null;
}

function grupo(
  campo: Campo,
  epoca: Epoca,
  gm: GrupoMadurez,
  ajustes: AjustesRecomendacion,
  x0: number,
  precio: number,
): ResultadoGrupo {
  const desde = CAMPANAS.length - ajustes.campanas;
  const elegibles = ensayos(gm, epoca)
    .filter((e) => e.campana >= desde)
    .map((e) => ({ ...e, km: distanciaKm(campo.lat, campo.lon, e.loc.lat, e.loc.lon) }))
    .filter((e) => e.km <= ajustes.radioKm);
  const nLocalidades = new Set(elegibles.map((e) => e.loc.cod)).size;
  const vacio = {
    grupoMadurez: gm,
    nLocalidades,
    nEnsayos: elegibles.length,
    rangoMediasKgHa: null,
    ranking: [],
    datosInsuficientes: [],
    sensibilidad: { primeroCambia: false, primeroConMenos15: "", primeroConMas15: "" },
  };
  if (!elegibles.length) return { ...vacio, estado: "sin_ensayos" };
  if (nLocalidades < 3) return { ...vacio, estado: "pocas_localidades" };

  const medias = elegibles.map((e) => e.media);
  const porCultivar = new Map<
    string,
    { e: (typeof elegibles)[number]; rinde: number; sig: "+" | "a" | null }[]
  >();
  for (const e of elegibles) {
    for (const en of e.entradas) {
      const lista = porCultivar.get(en.cultivar) ?? [];
      lista.push({ e, rinde: en.rinde, sig: en.sig });
      porCultivar.set(en.cultivar, lista);
    }
  }

  const costo = COSTO_SEMILLA_USD_HA[epoca];
  const resultados: (ResultadoCultivar & { suficiente: boolean })[] = [];
  for (const [cultivar, obs] of porCultivar) {
    const xs = obs.map((o) => o.e.media);
    const ys = obs.map((o) => o.rinde);
    const campanas = new Set(obs.map((o) => o.e.campana)).size;
    const ajuste = obs.length >= 3 ? ajustar(xs, ys, x0) : null;
    const ensayosTraza: EnsayoTraza[] = obs
      .map((o) => ({
        codigo: o.e.codigo,
        campana: CAMPANAS[o.e.campana],
        localidad: o.e.loc.nombre,
        distanciaKm: Math.round(o.e.km),
        rindeKgHa: o.rinde,
        mediaKgHa: o.e.media,
        sig: o.sig,
        fechaInferida: false,
      }))
      .toSorted((p, q) => q.campana.localeCompare(p.campana) || p.distanciaKm - q.distanciaKm);
    resultados.push({
      cultivar,
      a: ajuste ? ajuste.a : null,
      b: ajuste ? ajuste.b : null,
      r2: ajuste ? ajuste.r2 : null,
      rindeEsperadoKgHa: ajuste ? Math.round(ajuste.y0) : null,
      intervalo80: ajuste
        ? [Math.round(ajuste.intervalo[0]), Math.round(ajuste.intervalo[1])]
        : null,
      nEnsayos: obs.length,
      nCampanas: campanas,
      nLocalidades: new Set(obs.map((o) => o.e.loc.cod)).size,
      grupoLider: { enLider: obs.filter((o) => o.sig).length, conDato: obs.length },
      indiceRelativoMedio: obs.reduce((s, o) => s + (o.rinde / o.e.media) * 100, 0) / obs.length,
      costoSemillaUsdHa: costo,
      fuenteCostoSemilla: "referencia_regional",
      margenUsdHa: ajuste ? (ajuste.y0 / 1000) * precio - costo : null,
      noDistinguibleDelPrimero: false,
      extrapolacion: x0 < Math.min(...xs) || x0 > Math.max(...xs),
      ensayos: ensayosTraza,
      suficiente: obs.length >= 5 && campanas >= 2,
    });
  }

  const sinMarca = ({ suficiente: _s, ...r }: (typeof resultados)[number]): ResultadoCultivar => r;
  const ranking = resultados
    .filter((r) => r.suficiente)
    .toSorted((p, q) => (q.rindeEsperadoKgHa ?? 0) - (p.rindeEsperadoKgHa ?? 0))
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
      .toSorted((p, q) => q.nEnsayos - p.nEnsayos)
      .map(sinMarca),
    sensibilidad: {
      primeroCambia: !!primero && (menos !== primero.cultivar || mas !== primero.cultivar),
      primeroConMenos15: menos,
      primeroConMas15: mas,
    },
  };
}

/** Recomendación simulada para un campo. null si el campo no tiene rindes de esa época. */
export function simularRecomendacion(
  campo: Campo,
  epoca: Epoca,
  ajustes: AjustesRecomendacion,
  precioUsdT: number,
): RespuestaRecomendacion | null {
  const x0 = promedioCampo(campo, epoca);
  if (x0 === null) return null;
  const n = campo.rindes.filter((r) => r.epoca === epoca).length;
  const avisos: string[] = [];
  if (n === 1) {
    avisos.push(
      `Tu campo tiene un solo rinde de ${epoca}: el ambiente queda ubicado con poca base. Cargá más campañas si las tenés.`,
    );
  }
  if (epoca === "segunda") {
    avisos.push(
      "Los ensayos de segunda fecha pueden incluir primeras tardías, no sólo soja de segunda.",
    );
  }
  return {
    epoca,
    ajustes,
    x0: { kgHa: Math.round(x0), metodo: "promedio_simple", promedioSimpleKgHa: Math.round(x0) },
    grupos: ajustes.gruposMadurez.map((gm) => grupo(campo, epoca, gm, ajustes, x0, precioUsdT)),
    avisos,
    versionDatos: "simulados (sin ensayos reales cargados)",
    fuente: "RECSO (INTA–ASA), SoyVAR",
  };
}
