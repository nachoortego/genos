// Formato es-AR: coma decimal, punto de miles, unidades con espacio.

const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** 3303 → "3.303". */
export function fmtEntero(n: number): string {
  return entero.format(n);
}

/** fmtDecimal(0.876, 2) → "0,88". */
export function fmtDecimal(n: number, digitos: number): string {
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: digitos,
    maximumFractionDigits: digitos,
  }).format(n);
}

/** 3303 → "3.303 kg/ha". */
export function fmtKgHa(n: number): string {
  return `${fmtEntero(n)} kg/ha`;
}

/** Coordenada en grados decimales con 4 decimales: "−33,8900". */
export function fmtCoord(n: number): string {
  return fmtDecimal(n, 4).replace("-", "−");
}

/** "2023/24" → "23/24", como escribe la marca las campañas. */
export function fmtCampana(campana: string): string {
  return campana.length === 7 ? campana.slice(2) : campana;
}

/**
 * Lee un número escrito a mano, con coma o punto decimal y con o sin punto de
 * miles: "-33,89", "-33.89", "3.450", "3450". Devuelve null si no es número.
 */
export function parseNumero(texto: string): number | null {
  let t = texto.trim().replace(/\s/g, "").replace("−", "-");
  if (!t) return null;
  if (t.includes(",")) {
    t = t.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) {
    // "3.450": punto de miles.
    t = t.replace(/\./g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** Campaña anterior: "2023/24" → "2022/23". */
export function campanaAnterior(campana: string): string {
  const inicio = Number(campana.slice(0, 4)) - 1;
  return `${inicio}/${String((inicio + 1) % 100).padStart(2, "0")}`;
}

/** Campaña de cosecha más reciente para una fecha: en noviembre de 2026, "2025/26". */
export function ultimaCampanaCosechada(hoy: Date): string {
  const anio = hoy.getFullYear();
  // La soja se cosecha entre marzo y junio: desde julio la campaña que termina ese año ya cerró.
  const inicio = hoy.getMonth() >= 6 ? anio - 1 : anio - 2;
  return `${inicio}/${String((inicio + 1) % 100).padStart(2, "0")}`;
}
