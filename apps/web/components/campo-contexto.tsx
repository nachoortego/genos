"use client";

import { createContext, useContext } from "react";
import type {
  AjustesRecomendacion,
  Campo,
  Epoca,
  GrupoMadurez,
  RespuestaRecomendacion,
} from "@boilerplate/types";
import type { Remoto } from "@/lib/use-api";

/** Lo que comparten las pestañas de un campo: el campo y los ajustes elegidos. */
export type CampoContexto = {
  campo: Campo;
  recargar: () => void;
  /** Época efectiva: si el campo no tiene rindes de la elegida, la otra. */
  epoca: Epoca;
  setEpoca: (e: Epoca) => void;
  /** Épocas sin rindes cargados en este campo. */
  sinEpoca: Epoca[];
  ajustes: AjustesRecomendacion;
  setAjustes: (f: (a: AjustesRecomendacion) => AjustesRecomendacion) => void;
  gmVisible: GrupoMadurez;
  setGmVisible: (gm: GrupoMadurez) => void;
  /** Recomendación del motor para los ajustes actuales (POST /recomendacion). */
  recomendacion: {
    remoto: Remoto<RespuestaRecomendacion>;
    recargar: () => void;
    /** Hay ajustes nuevos todavía sin respuesta. */
    calculando: boolean;
  };
};

export const CampoCtx = createContext<CampoContexto | null>(null);

export function useCampo(): CampoContexto {
  const ctx = useContext(CampoCtx);
  if (!ctx) throw new Error("useCampo va dentro de la página de un campo");
  return ctx;
}
