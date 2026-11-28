// De la salida cruda del LLM a un borrador del formulario. Funciones puras:
// el modelo transcribe y acá se decide qué se carga, siempre igual para la
// misma entrada (docs/especificacion-carga-llm.md, sección 5).

import type {
  AvisoExtraccion,
  BorradorCampo,
  Epoca,
  ExtraccionCampo,
  RindeCampo,
} from "@boilerplate/types";
import { dentroDeLaRegion, REGION_NOMBRE } from "../campos/region";
import {
  campanaValida,
  ordenarRindes,
  problemaEnRindes,
  ultimaCampanaCosechada,
} from "../campos/rindes";
import { UNIDADES, type RindeLlm, type SalidaLlm, type UnidadLlm } from "./esquema";

export const MAX_NOMBRE = 80;
export const RINDE_MIN = 1;
export const RINDE_MAX = 10_000;
/** Fuera de esto un rinde de soja es raro: se carga, con aviso. */
export const RINDE_HABITUAL: [number, number] = [800, 6_500];

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 3 });
const fmt = (n: number) => numero.format(n);

// ---------------------------------------------------------------------------
// Validación de la salida (aunque el esquema sea estricto)
// ---------------------------------------------------------------------------

const esTextoONull = (v: unknown) => v === null || typeof v === "string";
const esNumeroONull = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));

/** true si `x` cumple el esquema de SalidaLlm. */
export function cumpleEsquema(x: unknown): x is SalidaLlm {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const o = x as Record<string, unknown>;
  if (!esTextoONull(o.nombre) || !esTextoONull(o.citaCoordenadas)) return false;
  if (!esNumeroONull(o.lat) || !esNumeroONull(o.lon)) return false;
  if (!Array.isArray(o.dudas) || !o.dudas.every((d) => typeof d === "string")) return false;
  if (!Array.isArray(o.rindes)) return false;
  return o.rindes.every((r: unknown) => {
    if (!r || typeof r !== "object") return false;
    const y = r as Record<string, unknown>;
    return (
      typeof y.campanaTexto === "string" &&
      (y.epoca === null || y.epoca === "primera" || y.epoca === "segunda") &&
      typeof y.valor === "number" &&
      Number.isFinite(y.valor) &&
      UNIDADES.includes(y.unidad as UnidadLlm) &&
      typeof y.cita === "string"
    );
  });
}

// ---------------------------------------------------------------------------
// Reglas, una por dato
// ---------------------------------------------------------------------------

export function normalizarNombre(nombre: string | null): {
  nombre: string | null;
  aviso?: AvisoExtraccion;
} {
  const limpio = (nombre ?? "").replace(/\s+/g, " ").trim();
  if (!limpio) return { nombre: null };
  if (limpio.length <= MAX_NOMBRE) return { nombre: limpio };
  return {
    nombre: limpio.slice(0, MAX_NOMBRE).trimEnd(),
    aviso: {
      dato: "nombre",
      codigo: "nombre_recortado",
      mensaje: `El nombre tenía más de ${MAX_NOMBRE} caracteres: lo recortamos.`,
    },
  };
}

// Misma regla que el formulario y CampoDto: la región de trabajo de la v0.
const dentro = dentroDeLaRegion;

export function normalizarCoordenadas(
  lat: number | null,
  lon: number | null,
): { lat: number | null; lon: number | null; aviso?: AvisoExtraccion } {
  if (lat === null && lon === null) return { lat: null, lon: null };
  if (lat === null || lon === null) {
    return {
      lat: null,
      lon: null,
      aviso: {
        dato: "coordenadas",
        codigo: "descartado",
        mensaje: `Encontramos sólo la ${lat === null ? "longitud" : "latitud"} (${fmt(
          (lat ?? lon)!,
        )}): cargá las coordenadas a mano.`,
      },
    };
  }
  if (dentro(lat, lon)) return { lat, lon };

  const original = `${fmt(lat)}, ${fmt(lon)}`;
  const candidatos: [number, number, string][] = [
    [lon, lat, "estaban invertidas"],
    [-Math.abs(lat), -Math.abs(lon), "les faltaba el signo negativo"],
    [-Math.abs(lon), -Math.abs(lat), "estaban invertidas y sin signo negativo"],
  ];
  for (const [la, lo, motivo] of candidatos) {
    if (dentro(la, lo)) {
      return {
        lat: la,
        lon: lo,
        aviso: {
          dato: "coordenadas",
          codigo: "coordenadas_corregidas",
          mensaje: `Decía ${original} y ${motivo}: las dejamos en ${fmt(la)}, ${fmt(lo)}. Revisalas en el mapa.`,
        },
      };
    }
  }
  return {
    lat: null,
    lon: null,
    aviso: {
      dato: "coordenadas",
      codigo: "coordenadas_fuera",
      mensaje: `Las coordenadas ${original} caen fuera de ${REGION_NOMBRE}, donde trabaja Genos por ahora: no las cargamos.`,
    },
  };
}

const anio = (s: string): number => {
  const n = Number(s);
  if (s.length === 4) return n;
  return n >= 80 ? 1900 + n : 2000 + n;
};

/** "23/24", "2023-24", "2023/2024", "campaña 2023-2024" → "2023/24". null si no se puede resolver. */
export function normalizarCampana(texto: string): string | null {
  const m = /(?<!\d)(\d{4}|\d{2})\s*[/\-–]\s*(\d{4}|\d{2})(?!\d)/.exec(texto);
  if (!m) return null;
  const inicio = anio(m[1]);
  const fin = anio(m[2]);
  if (fin !== inicio + 1) return null;
  const campana = `${inicio}/${String(fin % 100).padStart(2, "0")}`;
  return campanaValida(campana) ? campana : null;
}

/** De un valor y su unidad a kg/ha, sin redondear. null si la unidad no se puede suponer. */
export function aKgHa(
  valor: number,
  unidad: UnidadLlm,
): { kgHa: number; supuesta: Exclude<UnidadLlm, "desconocida"> | null } | null {
  if (unidad === "kg/ha") return { kgHa: valor, supuesta: null };
  if (unidad === "qq/ha") return { kgHa: valor * 100, supuesta: null };
  if (unidad === "t/ha") return { kgHa: valor * 1000, supuesta: null };
  if (valor >= 1000 && valor <= 10_000) return { kgHa: valor, supuesta: "kg/ha" };
  if (valor >= 10 && valor <= 100) return { kgHa: valor * 100, supuesta: "qq/ha" };
  if (valor >= 1 && valor < 10) return { kgHa: valor * 1000, supuesta: "t/ha" };
  return null;
}

const nombreEpoca = (e: Epoca) => (e === "primera" ? "primera" : "segunda");

/** Un rinde del LLM: cargado con sus avisos, o descartado con el aviso que lo explica. */
export function normalizarRinde(
  r: RindeLlm,
  hoy = new Date(),
): {
  rinde: RindeCampo | null;
  avisos: AvisoExtraccion[];
} {
  const textoCampana = r.campanaTexto.trim();
  const valorOriginal = `${fmt(r.valor)}${r.unidad === "desconocida" ? "" : ` ${r.unidad}`}`;

  const campana = normalizarCampana(textoCampana);
  if (!campana) {
    return {
      rinde: null,
      avisos: [
        {
          dato: "rinde",
          codigo: "campana_ambigua",
          ...(r.epoca ? { epoca: r.epoca } : {}),
          mensaje: `No pudimos saber a qué campaña corresponde "${textoCampana}" (${valorOriginal}): no lo cargamos. Si sabés cuál es, agregalo a mano.`,
        },
      ],
    };
  }

  const ultima = ultimaCampanaCosechada(hoy);
  if (campana > ultima) {
    return {
      rinde: null,
      avisos: [
        {
          dato: "rinde",
          codigo: "descartado",
          campana,
          ...(r.epoca ? { epoca: r.epoca } : {}),
          mensaje: `La campaña ${campana} (${valorOriginal}) todavía no se cosechó: la última es ${ultima}. No la cargamos.`,
        },
      ],
    };
  }

  const conversion = aKgHa(r.valor, r.unidad);
  if (!conversion) {
    return {
      rinde: null,
      avisos: [
        {
          dato: "rinde",
          codigo: "descartado",
          campana,
          ...(r.epoca ? { epoca: r.epoca } : {}),
          mensaje: `El rinde de ${campana} decía ${valorOriginal} y no pudimos saber en qué unidad está: no lo cargamos.`,
        },
      ],
    };
  }
  const kgHa = Math.round(conversion.kgHa);

  if (!r.epoca) {
    return {
      rinde: null,
      avisos: [
        {
          dato: "rinde",
          codigo: "epoca_faltante",
          campana,
          mensaje: `El rinde de ${campana} (${fmt(kgHa)} kg/ha) no dice si es de primera o de segunda: cargalo a mano con su época.`,
        },
      ],
    };
  }

  const base = { dato: "rinde" as const, campana, epoca: r.epoca };
  if (kgHa < RINDE_MIN || kgHa > RINDE_MAX) {
    return {
      rinde: null,
      avisos: [
        {
          ...base,
          codigo: "descartado",
          mensaje: `El rinde de ${campana} de ${nombreEpoca(r.epoca)} da ${fmt(kgHa)} kg/ha, fuera de 1 a 10.000: no lo cargamos.`,
        },
      ],
    };
  }

  const avisos: AvisoExtraccion[] = [];
  // "23/24" y "2023/24" son la misma escritura (la web muestra la corta): sin aviso.
  const mismaEscritura = textoCampana === campana || textoCampana === campana.slice(2);
  if (!mismaEscritura) {
    avisos.push({
      ...base,
      codigo: "campana_normalizada",
      mensaje: `Decía "${textoCampana}": lo cargamos como ${campana}.`,
    });
  }
  if (conversion.supuesta) {
    avisos.push({
      ...base,
      codigo: "unidad_supuesta",
      mensaje: `Decía ${fmt(r.valor)} sin unidad: por el número supusimos ${conversion.supuesta} y lo cargamos como ${fmt(kgHa)} kg/ha.`,
    });
  } else if (r.unidad !== "kg/ha") {
    avisos.push({
      ...base,
      codigo: "unidad_convertida",
      mensaje: `Decía ${valorOriginal}: lo pasamos a ${fmt(kgHa)} kg/ha.`,
    });
  }
  if (kgHa < RINDE_HABITUAL[0] || kgHa > RINDE_HABITUAL[1]) {
    avisos.push({
      ...base,
      codigo: "fuera_de_rango",
      mensaje: `${fmt(kgHa)} kg/ha es raro para soja: revisá que esté bien.`,
    });
  }
  return { rinde: { campana, epoca: r.epoca, rindeKgHa: kgHa }, avisos };
}

// ---------------------------------------------------------------------------
// Todo junto
// ---------------------------------------------------------------------------

export function normalizar(salida: SalidaLlm, hoy = new Date()): ExtraccionCampo {
  const avisos: AvisoExtraccion[] = [];

  const nombre = normalizarNombre(salida.nombre);
  if (nombre.aviso) avisos.push(nombre.aviso);

  const coords = normalizarCoordenadas(salida.lat, salida.lon);
  if (coords.aviso) avisos.push(coords.aviso);

  const rindes: RindeCampo[] = [];
  const vistos = new Set<string>();
  for (const r of salida.rindes) {
    const n = normalizarRinde(r, hoy);
    if (n.rinde) {
      const clave = `${n.rinde.campana}|${n.rinde.epoca}`;
      if (vistos.has(clave)) {
        avisos.push({
          dato: "rinde",
          campana: n.rinde.campana,
          epoca: n.rinde.epoca,
          codigo: "duplicado",
          mensaje: `La campaña ${n.rinde.campana} de ${nombreEpoca(n.rinde.epoca)} aparecía dos veces: dejamos la primera y descartamos ${fmt(n.rinde.rindeKgHa)} kg/ha.`,
        });
        continue;
      }
      vistos.add(clave);
      rindes.push(n.rinde);
    }
    avisos.push(...n.avisos);
  }

  for (const duda of salida.dudas) {
    const texto = duda.replace(/\s+/g, " ").trim();
    if (texto) avisos.push({ dato: "general", codigo: "duda", mensaje: texto.slice(0, 300) });
  }

  const borrador: BorradorCampo = {
    nombre: nombre.nombre,
    lat: coords.lat,
    lon: coords.lon,
    rindes: ordenarRindes(rindes),
  };
  // Por construcción no tiene que haber problemas; si los hay, es un bug acá.
  const problema = problemaEnRindes(borrador.rindes, hoy);
  if (problema) throw new Error(`normalizar dejó rindes inválidos: ${problema}`);

  if (!borrador.nombre && borrador.lat === null && !borrador.rindes.length) {
    avisos.unshift({
      dato: "general",
      codigo: "sin_datos",
      mensaje:
        "No encontramos datos de un campo en lo que mandaste. Probá con otro archivo o cargalo a mano.",
    });
  }
  return { borrador, avisos };
}
