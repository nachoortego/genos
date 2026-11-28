import type { RindeCampo } from "@boilerplate/types";

/** "2023/24": el segundo año es el siguiente al primero. */
export function campanaValida(campana: string): boolean {
  const m = /^(\d{4})\/(\d{2})$/.exec(campana);
  if (!m) return false;
  const inicio = Number(m[1]);
  return inicio >= 1980 && (inicio + 1) % 100 === Number(m[2]);
}

/** Devuelve el primer problema de la lista de rindes, o null si está bien. */
export function problemaEnRindes(rindes: RindeCampo[]): string | null {
  const vistos = new Set<string>();
  for (const r of rindes) {
    if (!campanaValida(r.campana)) {
      return `La campaña "${r.campana}" no es válida: usá el formato 2023/24.`;
    }
    const clave = `${r.campana}|${r.epoca}`;
    if (vistos.has(clave)) {
      return `La campaña ${r.campana} de ${r.epoca} está cargada dos veces.`;
    }
    vistos.add(clave);
  }
  return null;
}

/** De la campaña más reciente a la más vieja; primera antes que segunda. */
export function ordenarRindes<T extends RindeCampo>(rindes: T[]): T[] {
  return rindes.toSorted(
    (x, y) => y.campana.localeCompare(x.campana) || x.epoca.localeCompare(y.epoca),
  );
}
