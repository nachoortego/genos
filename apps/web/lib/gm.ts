import type { GrupoMadurez } from "@boilerplate/types";

export const GRUPOS: GrupoMadurez[] = ["3c", "3L", "4c", "4L", "5c", "5L", "6c", "6L", "7-8"];
export const GRUPOS_POR_DEFECTO: GrupoMadurez[] = ["4c", "4L", "5c"];

const ROMANO: Record<string, string> = { "3": "III", "4": "IV", "5": "V", "6": "VI" };

/** "4c" → "GM IV corto", como lo escribe la marca. */
export function nombreGrupo(gm: GrupoMadurez): string {
  if (gm === "7-8") return "GM VII-VIII";
  return `GM ${ROMANO[gm[0]]} ${gm[1] === "c" ? "corto" : "largo"}`;
}

/** "4c" → "IV corto", para chips y columnas. */
export function nombreGrupoCorto(gm: GrupoMadurez): string {
  return nombreGrupo(gm).slice(3);
}
