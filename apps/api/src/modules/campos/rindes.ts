import type { RindeCampo } from "@boilerplate/types";

/** "2023/24": el segundo año es el siguiente al primero. */
export function campanaValida(campana: string): boolean {
  const m = /^(\d{4})\/(\d{2})$/.exec(campana);
  if (!m) return false;
  const inicio = Number(m[1]);
  return inicio >= 1980 && (inicio + 1) % 100 === Number(m[2]);
}

/**
 * Campaña de cosecha más reciente para una fecha: en noviembre de 2026,
 * "2025/26". Igual que `ultimaCampanaCosechada` de apps/web/lib/formato.ts.
 */
export function ultimaCampanaCosechada(hoy: Date): string {
  // La soja se cosecha entre marzo y junio: desde julio la campaña de ese año ya cerró.
  const inicio = hoy.getMonth() >= 6 ? hoy.getFullYear() - 1 : hoy.getFullYear() - 2;
  return `${inicio}/${String((inicio + 1) % 100).padStart(2, "0")}`;
}

/** Devuelve el primer problema de la lista de rindes, o null si está bien. */
export function problemaEnRindes(rindes: RindeCampo[], hoy = new Date()): string | null {
  const ultima = ultimaCampanaCosechada(hoy);
  const vistos = new Set<string>();
  for (const r of rindes) {
    if (!campanaValida(r.campana)) {
      return `La campaña "${r.campana}" no es válida: usá el formato 2023/24.`;
    }
    if (r.campana > ultima) {
      return `La campaña ${r.campana} todavía no se cosechó: la última es ${ultima}.`;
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
