"use client";

import { createContext, useContext } from "react";
import type { AjustesRecomendacion, Campo, Epoca, GrupoMadurez } from "@boilerplate/types";

/** Lo que comparten las pestañas de un campo: el campo y los ajustes elegidos. */
export type CampoContexto = {
  campo: Campo;
  recargar: () => void;
  epoca: Epoca;
  setEpoca: (e: Epoca) => void;
  ajustes: AjustesRecomendacion;
  setAjustes: (f: (a: AjustesRecomendacion) => AjustesRecomendacion) => void;
  gmVisible: GrupoMadurez;
  setGmVisible: (gm: GrupoMadurez) => void;
};

export const CampoCtx = createContext<CampoContexto | null>(null);

export function useCampo(): CampoContexto {
  const ctx = useContext(CampoCtx);
  if (!ctx) throw new Error("useCampo va dentro de la página de un campo");
  return ctx;
}
