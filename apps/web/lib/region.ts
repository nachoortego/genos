// Región de trabajo de la v0: soja de la llanura pampeana en Santa Fe y Buenos
// Aires. Contorno aproximado de las dos provincias juntas (lon, lat), con margen
// de unos kilómetros: alcanza para frenar campos de otras zonas, no para
// resolver un límite provincial al metro. La API tiene la misma en
// apps/api/src/modules/campos/region.ts (la que manda): si cambia una, cambiá la otra.
export const REGION_NOMBRE = "Santa Fe o Buenos Aires";

export const CONTORNO: [lon: number, lat: number][] = [
  [-61.75, -27.95],
  [-59.45, -27.95],
  [-59.45, -29.5],
  [-60.15, -30.6],
  [-60.55, -31.65],
  [-60.45, -32.6],
  [-60.2, -33.2],
  [-59.2, -33.65],
  [-58.45, -33.85],
  [-58.3, -34.5],
  [-57.75, -34.85],
  [-57.05, -35.35],
  [-56.6, -36.3],
  [-57.45, -38.05],
  [-58.7, -38.65],
  [-60.0, -38.95],
  [-61.5, -39.05],
  [-62.15, -38.75],
  [-62.0, -39.5],
  [-62.35, -40.5],
  [-62.75, -41.1],
  [-63.45, -41.1],
  [-63.45, -35.0],
  [-63.0, -34.45],
  [-62.95, -34.15],
  [-62.25, -33.85],
  [-61.95, -33.0],
  [-61.95, -31.5],
  [-61.8, -30.0],
];

/** Caja que envuelve al contorno, para filtros rápidos. */
export const LIMITES = {
  latMin: Math.min(...CONTORNO.map(([, lat]) => lat)),
  latMax: Math.max(...CONTORNO.map(([, lat]) => lat)),
  lonMin: Math.min(...CONTORNO.map(([lon]) => lon)),
  lonMax: Math.max(...CONTORNO.map(([lon]) => lon)),
};

/** Ray casting sobre el contorno. */
export function dentroDeLaRegion(lat: number, lon: number): boolean {
  let dentro = false;
  for (let i = 0, j = CONTORNO.length - 1; i < CONTORNO.length; j = i++) {
    const [xi, yi] = CONTORNO[i];
    const [xj, yj] = CONTORNO[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
