// Precios de semilla por cultivar de la lista de Campo Simple, ya unidos a los
// nombres de RECSO. Copia de los ítems "seguro" de
// data/precios-semilla-camposimple.json: un test falla si difieren.
//
// Límites (contexto, sección 6): es un solo distribuidor, sin fecha de
// vigencia, sin aclarar IVA ni condiciones de pago, y sólo Don Mario, Stine y NS.

import type { PrecioSemilla } from "./costos";

export const LISTA_CAMPO_SIMPLE = {
  nombre: "Campo Simple",
  url: "https://www.camposimple.com.ar/default/semillas/soja.html",
  consultado: "2026-11-28",
};

const FUENTE = `${LISTA_CAMPO_SIMPLE.nombre} (lista de un distribuidor)`;

const bigbag = (usd: number): PrecioSemilla => ({
  unidad: "usd_bolsa",
  valor: usd,
  kgPorBolsa: 800,
  fuente: FUENTE,
  fecha: LISTA_CAMPO_SIMPLE.consultado,
});

/** Por nombre de RECSO, como lo muestra el ranking. USD por bigbag de 800 kg. */
export const PRECIOS_CAMPO_SIMPLE: Record<string, PrecioSemilla> = {
  "DM 40E23 SE": bigbag(940),
  "DM46E25 SE": bigbag(990),
  "DM 47E23 SE": bigbag(920),
  "STINE 40EC53": bigbag(1100),
  "STINE 46EA23": bigbag(980),
  "STINE 48EC53": bigbag(960),
};

/** Cultivares de la lista que no se usan, con el motivo, para mostrarlo. */
export const NO_USADOS_CAMPO_SIMPLE: { cultivar: string; motivo: string }[] = [
  {
    cultivar: "DM 50E22 SE",
    motivo:
      "RECSO ensayó DM 50E22 STS: mismo número, otra tecnología. Falta confirmar que sea el mismo.",
  },
  {
    cultivar:
      "DM 50E25 SE, DM 60K60 SCE, DM 64K64 SCE, DM 70K70 SCE, DM 75K75 CE, DM 80K80 SCE y NS 5023 STS",
    motivo: "No aparecen en los ensayos de RECSO cargados.",
  },
];

/** Si el usuario cargó su propio precio para un cultivar, gana el suyo. */
export function preciosConLista(
  propios: Record<string, PrecioSemilla>,
  usarLista: boolean,
): Record<string, PrecioSemilla> {
  return usarLista ? { ...PRECIOS_CAMPO_SIMPLE, ...propios } : propios;
}
