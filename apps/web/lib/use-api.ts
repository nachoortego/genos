"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./auth-context";
import { ApiError, apiFetch } from "./api";

export type Remoto<T> =
  | { estado: "cargando" }
  | { estado: "error"; mensaje: string; status?: number }
  | { estado: "ok"; data: T };

/** Mensaje para mostrar de un error de la API, en la voz de Genos. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return "No encontramos lo que buscás. Puede que se haya borrado.";
    if (error.status >= 500) return "La API respondió con un error. Probá de nuevo en un rato.";
    return error.message;
  }
  return "No hay conexión con la API. Revisá tu conexión y probá de nuevo.";
}

/** GET autenticado con estados de carga y error, y `recargar` para reintentar. */
export function useApi<T>(path: string | null) {
  const { getToken } = useAuth();
  const [remoto, setRemoto] = useState<Remoto<T>>({ estado: "cargando" });
  const [intento, setIntento] = useState(0);
  const ultimoPath = useRef<string | null>(null);

  useEffect(() => {
    if (!path) return;
    let vigente = true;
    // Al recargar el mismo recurso se mantiene lo que ya se ve; con otro, se
    // muestra la carga.
    const mismo = ultimoPath.current === path;
    ultimoPath.current = path;
    setRemoto((r) => (mismo && r.estado === "ok" ? r : { estado: "cargando" }));
    (async () => {
      try {
        const token = (await getToken()) ?? undefined;
        const data = await apiFetch<T>(path, { token });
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
  }, [path, getToken, intento]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  return { remoto, recargar };
}
