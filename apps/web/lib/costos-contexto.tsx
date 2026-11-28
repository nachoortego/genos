"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  PRECIO_SOJA_REFERENCIA,
  SIEMBRA_REFERENCIA,
  type ParametrosCosto,
  type PrecioSemilla,
  type Siembra,
  type TipoSemilla,
} from "./costos";
import { preciosConLista } from "./precios-lista";

/**
 * Parámetros de costo que elige el usuario. Por ahora viven en el navegador
 * (localStorage): son precios y supuestos de siembra, no datos del campo.
 * Cuando exista la tabla de precios en la API, los precios por cultivar salen
 * de ahí.
 */
export type EstadoCostos = {
  precioSoja: { usdPorT: number; fuente: string; fecha: string };
  siembra: Siembra;
  tipoSemilla: TipoSemilla;
  /** null = el valor del grano (precio de la soja ÷ 1.000). */
  usoPropioUsdKg: number | null;
  /** Los que carga el usuario. Le ganan a la lista. */
  preciosPorCultivar: Record<string, PrecioSemilla>;
  /** Usar la lista de Campo Simple para los cultivares sin precio propio. */
  usarLista: boolean;
};

const INICIAL: EstadoCostos = {
  precioSoja: PRECIO_SOJA_REFERENCIA,
  siembra: SIEMBRA_REFERENCIA,
  tipoSemilla: "fiscalizada",
  usoPropioUsdKg: null,
  preciosPorCultivar: {},
  usarLista: true,
};

const CLAVE = "genos:costos:v1";

type Ctx = {
  estado: EstadoCostos;
  set: (f: (e: EstadoCostos) => EstadoCostos) => void;
  restablecer: () => void;
  parametros: ParametrosCosto;
};

const CostosCtx = createContext<Ctx | null>(null);

export function CostosProvider({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<EstadoCostos>(INICIAL);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE);
      if (guardado) setEstado({ ...INICIAL, ...(JSON.parse(guardado) as Partial<EstadoCostos>) });
    } catch {
      // Sin acceso al almacenamiento: quedan los valores por defecto.
    }
    setListo(true);
  }, []);

  useEffect(() => {
    if (!listo) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch {
      // Ídem: se pierde al recargar, pero la página funciona.
    }
  }, [estado, listo]);

  const set = useCallback((f: (e: EstadoCostos) => EstadoCostos) => setEstado(f), []);
  const restablecer = useCallback(() => setEstado(INICIAL), []);

  const parametros = useMemo<ParametrosCosto>(
    () => ({
      precioSoja: estado.precioSoja,
      siembra: estado.siembra,
      tipoSemilla: estado.tipoSemilla,
      usoPropioUsdKg: estado.usoPropioUsdKg ?? estado.precioSoja.usdPorT / 1000,
      preciosPorCultivar: preciosConLista(estado.preciosPorCultivar, estado.usarLista),
    }),
    [estado],
  );

  return (
    <CostosCtx.Provider value={{ estado, set, restablecer, parametros }}>
      {children}
    </CostosCtx.Provider>
  );
}

export function useCostos(): Ctx {
  const ctx = useContext(CostosCtx);
  if (!ctx) throw new Error("useCostos va dentro de CostosProvider");
  return ctx;
}
