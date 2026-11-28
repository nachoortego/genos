// Funciones puras de la ingesta de ensayos de SoyVAR (CSV "ensayos_limpios").
// No tocan la base: el script prisma/ingesta-soyvar.ts las usa para armar el
// lote y después lo carga. Los CSV son datos no confiables: se parsean, nunca
// se ejecutan.

export type EpocaEnsayo = "primera" | "segunda";

/** Columnas que tiene que traer el CSV. */
export const COLUMNAS = [
  "clave_fuente",
  "campana",
  "localidad",
  "grupo_madurez",
  // Pese al nombre, trae el código de ensayo de RECSO ("22AdM4c1").
  "epoca",
  "n_entradas_pub",
  "media_pub_kg_ha",
  "valido",
  "motivo",
  "cultivar",
  "clave_cultivar",
  "rinde_kg_ha",
  "indice_pct",
  "sig",
] as const;

type Fila = Record<(typeof COLUMNAS)[number], string>;

export interface CodigoEnsayo {
  sitio: string;
  ordenFecha: number | null;
  sufijo: string | null;
  epoca: EpocaEnsayo;
  fechaInferida: boolean;
}

export interface EnsayoLote {
  codigo: string;
  campana: string;
  localidad: string;
  grupoMadurez: string;
  nEntradas: number;
  mediaKgHa: number;
  valido: boolean;
  motivo: string | null;
  codigoParseado: CodigoEnsayo;
}

export interface ResultadoLote {
  codigo: string;
  clave: string;
  rindeKgHa: number;
  indicePct: number;
  sig: "+" | "a" | null;
  orden: number;
}

export interface CultivarLote {
  clave: string;
  nombre: string;
  alias: string[];
}

export interface Lote {
  ensayos: EnsayoLote[];
  resultados: ResultadoLote[];
  cultivares: CultivarLote[];
  localidades: string[];
  filas: number;
}

/** CSV con coma, comillas dobles opcionales (RFC 4180) y BOM opcional. */
export function parsearCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = "";
  let comillas = false;
  const s = texto.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (comillas) {
      if (c === '"' && s[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') {
        comillas = false;
      } else {
        campo += c;
      }
    } else if (c === '"') {
      comillas = true;
    } else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = "";
    } else {
      campo += c;
    }
  }
  if (campo !== "" || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas.filter((f) => !(f.length === 1 && f[0] === ""));
}

/** Filas como objetos. Falla si falta una columna o una fila tiene otro largo. */
export function filasComoObjetos(tabla: string[][]): Fila[] {
  const [encabezado, ...resto] = tabla;
  if (!encabezado) throw new Error("El CSV está vacío.");
  const faltan = COLUMNAS.filter((c) => !encabezado.includes(c));
  if (faltan.length) throw new Error(`Faltan columnas: ${faltan.join(", ")}.`);
  return resto.map((valores, i) => {
    if (valores.length !== encabezado.length) {
      throw new Error(
        `La fila ${i + 2} tiene ${valores.length} campos y el encabezado ${encabezado.length}.`,
      );
    }
    return Object.fromEntries(encabezado.map((c, j) => [c, valores[j]])) as Fila;
  });
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");

/**
 * Código de RECSO: AA (año de cosecha) + sitio + GM + dígito de fecha opcional
 * + letras opcionales. Ej.: "25PER4L1I", "209dJ3L1", "22SCH7-81", "25PER4LA".
 * El GM viene en su propia columna y sirve de ancla, porque el sitio puede
 * tener dígitos ("9dJ") y el GM guiones ("7-8").
 */
export function parsearCodigo(codigo: string, campana: string, gm: string): CodigoEnsayo {
  const m = new RegExp(`^(\\d{2})(.+?)${escapar(gm)}(\\d?)([A-Za-zÑñ]*)$`).exec(codigo);
  if (!m) throw new Error(`El código "${codigo}" no sigue el patrón para el GM ${gm}.`);
  const [, anio, sitio, digito, letras] = m;
  if (anio !== campana.slice(-2)) {
    throw new Error(`El código "${codigo}" no corresponde a la campaña ${campana}.`);
  }
  const ordenFecha = digito ? Number(digito) : null;
  return {
    sitio,
    ordenFecha,
    sufijo: letras || null,
    // Default del plan (sección 1): 1 o sin dígito = primera; 2 o más = tardía o segunda.
    epoca: ordenFecha === null || ordenFecha === 1 ? "primera" : "segunda",
    fechaInferida: ordenFecha === null,
  };
}

/** Saca espacios duros y dobles de un nombre publicado. */
export function limpiarNombre(nombre: string): string {
  return nombre.replace(/ /g, " ").replace(/\s+/g, " ").trim();
}

function numero(valor: string, campo: string, fila: number): number {
  const n = Number(valor);
  if (valor.trim() === "" || !Number.isFinite(n)) {
    throw new Error(`La fila ${fila} tiene "${valor}" en ${campo}, que no es un número.`);
  }
  return n;
}

function sig(valor: string, fila: number): "+" | "a" | null {
  const v = valor.trim();
  if (v === "") return null;
  if (v === "+" || v === "a") return v;
  throw new Error(`La fila ${fila} tiene "${valor}" en sig: se esperaba "+", "a" o vacío.`);
}

/**
 * Arma el lote a cargar. Deduplica por (código, clave de cultivar): si la misma
 * fila viene en dos archivos, se queda con una; si viene con otro rinde, falla.
 * El orden se recalcula por rinde dentro de cada ensayo.
 */
export function armarLote(filas: Fila[]): Lote {
  const ensayos = new Map<string, EnsayoLote>();
  const resultados = new Map<string, ResultadoLote>();
  const nombres = new Map<string, Map<string, number>>();

  filas.forEach((f, i) => {
    const n = i + 2;
    const codigo = f.epoca.trim();
    const campana = f.campana.trim();
    const gm = f.grupo_madurez.trim();
    const ensayo: EnsayoLote = {
      codigo,
      campana,
      localidad: limpiarNombre(f.localidad),
      grupoMadurez: gm,
      nEntradas: numero(f.n_entradas_pub, "n_entradas_pub", n),
      mediaKgHa: numero(f.media_pub_kg_ha, "media_pub_kg_ha", n),
      valido: f.valido.trim().toLowerCase() === "true",
      motivo: f.motivo.trim() || null,
      codigoParseado: parsearCodigo(codigo, campana, gm),
    };
    const previo = ensayos.get(codigo);
    if (!previo) ensayos.set(codigo, ensayo);
    else if (
      previo.campana !== ensayo.campana ||
      previo.localidad !== ensayo.localidad ||
      previo.grupoMadurez !== ensayo.grupoMadurez ||
      previo.mediaKgHa !== ensayo.mediaKgHa
    ) {
      throw new Error(`El ensayo ${codigo} aparece con datos distintos (fila ${n}).`);
    }

    const clave = f.clave_cultivar.trim();
    if (!clave) throw new Error(`La fila ${n} no tiene clave_cultivar.`);
    const resultado: ResultadoLote = {
      codigo,
      clave,
      rindeKgHa: numero(f.rinde_kg_ha, "rinde_kg_ha", n),
      indicePct: numero(f.indice_pct, "indice_pct", n),
      sig: sig(f.sig, n),
      orden: 0,
    };
    const k = `${codigo}|${clave}`;
    const repetido = resultados.get(k);
    if (!repetido) resultados.set(k, resultado);
    else if (repetido.rindeKgHa !== resultado.rindeKgHa) {
      throw new Error(`${clave} en ${codigo} aparece con dos rindes distintos (fila ${n}).`);
    }

    const nombre = limpiarNombre(f.cultivar);
    const cuenta = nombres.get(clave) ?? new Map<string, number>();
    cuenta.set(nombre, (cuenta.get(nombre) ?? 0) + 1);
    nombres.set(clave, cuenta);
    // El alias guarda el nombre tal como vino (sin espacios en los bordes).
    const crudo = f.cultivar.trim();
    if (crudo !== nombre) cuenta.set(crudo, cuenta.get(crudo) ?? 0);
  });

  const porEnsayo = new Map<string, ResultadoLote[]>();
  for (const r of resultados.values()) {
    const lista = porEnsayo.get(r.codigo) ?? [];
    lista.push(r);
    porEnsayo.set(r.codigo, lista);
  }
  for (const lista of porEnsayo.values()) {
    lista
      .toSorted((a, b) => b.rindeKgHa - a.rindeKgHa || a.clave.localeCompare(b.clave))
      .forEach((r, i) => (r.orden = i + 1));
  }

  const cultivares: CultivarLote[] = [...nombres].map(([clave, cuenta]) => {
    const ordenados = [...cuenta].toSorted((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return { clave, nombre: ordenados[0][0], alias: ordenados.map(([a]) => a).toSorted() };
  });

  const listaEnsayos = [...ensayos.values()];
  return {
    ensayos: listaEnsayos,
    resultados: [...resultados.values()],
    cultivares: cultivares.toSorted((a, b) => a.clave.localeCompare(b.clave)),
    localidades: [...new Set(listaEnsayos.map((e) => e.localidad))].toSorted(),
    filas: filas.length,
  };
}

export interface LocalidadGeo {
  nombre: string;
  provincia: string | null;
  lat: number | null;
  lon: number | null;
  confianza: string | null;
  fuenteGeo: string | null;
  revisada: boolean;
}

function coord(v: string, min: number, max: number): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`Coordenada inválida: "${v}".`);
  return n;
}

/** data/localidades.csv, que escribe analysis/geocodificar.py. */
export function parsearLocalidades(texto: string): LocalidadGeo[] {
  const [encabezado, ...resto] = parsearCsv(texto);
  if (!encabezado) return [];
  const col = (c: string) => {
    const i = encabezado.indexOf(c);
    if (i < 0) throw new Error(`data/localidades.csv no tiene la columna ${c}.`);
    return i;
  };
  const [nombre, provincia, lat, lon, confianza, fuente, revisada] = [
    "nombre",
    "provincia",
    "lat",
    "lon",
    "confianza",
    "fuente_geo",
    "revisada",
  ].map(col);
  return resto.map((f) => ({
    nombre: limpiarNombre(f[nombre]),
    provincia: f[provincia].trim() || null,
    // Argentina continental: latitud entre -56 y -21, longitud entre -74 y -53.
    lat: coord(f[lat], -56, -21),
    lon: coord(f[lon], -74, -53),
    confianza: f[confianza].trim() || null,
    fuenteGeo: f[fuente].trim() || null,
    revisada: f[revisada].trim() === "true",
  }));
}
