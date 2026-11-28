"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  AjustesRecomendacion,
  Epoca,
  PedidoRecomendacion,
  RespuestaRecomendacion,
} from "@boilerplate/types";
import { useAuth } from "./auth-context";
import { ApiError, apiFetch } from "./api";
import { mensajeDeError, type Remoto } from "./use-api";

export type PedidoWeb = { epoca: Epoca; ajustes: AjustesRecomendacion; precio: number };

/**
 * Recomendación real: POST /recomendacion con los ensayos de RECSO cargados.
 * Reemplaza a `simularRecomendacion`. Pasale el pedido ya diferido (el
 * slider de radio dispara muchos cambios). `campoId` null no pide nada.
 *
 * Un 422 significa que el campo no tiene rindes de esa época.
 */
export function useRecomendacion(campoId: string | null, pedido: PedidoWeb) {
  const { getToken } = useAuth();
  const [remoto, setRemoto] = useState<Remoto<RespuestaRecomendacion>>({ estado: "cargando" });
  const [intento, setIntento] = useState(0);
  const clave = JSON.stringify(pedido);

  useEffect(() => {
    if (!campoId) return;
    let vigente = true;
    const p = JSON.parse(clave) as PedidoWeb;
    const body: PedidoRecomendacion = {
      campoId,
      epoca: p.epoca,
      ajustes: p.ajustes,
      precioSoja: { usdPorT: p.precio, fuente: "Ingresado por el usuario", fecha: "" },
    };
    (async () => {
      try {
        const token = (await getToken()) ?? undefined;
        const data = await apiFetch<RespuestaRecomendacion>("/recomendacion", {
          method: "POST",
          body: JSON.stringify(body),
          token,
        });
        if (vigente) setRemoto({ estado: "ok", data });
      } catch (error) {
        if (vigente) {
          setRemoto({
            estado: "error",
            mensaje: mensajeDeError(error),
            status: error instanceof ApiError ? error.status : undefined,
          });
        }
      }
    })();
    return () => {
      vigente = false;
    };
  }, [campoId, clave, getToken, intento]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  return { remoto, recargar };
}
