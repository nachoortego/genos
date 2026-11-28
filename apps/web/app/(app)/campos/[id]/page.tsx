"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import type { Campo, CampoInput } from "@boilerplate/types";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { mensajeDeError, useApi } from "@/lib/use-api";
import { CampoForm } from "@/components/campo-form";
import { Cargando, ErrorRemoto } from "@/components/estado";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function EditarCampoPage() {
  const { id } = useParams<{ id: string }>();
  const { getToken } = useAuth();
  const router = useRouter();
  const { remoto, recargar } = useApi<Campo>(`/campos/${id}`);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string>();
  const [guardado, setGuardado] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string>();

  const guardar = async (input: CampoInput) => {
    setGuardando(true);
    setError(undefined);
    setGuardado(false);
    try {
      await apiFetch<Campo>(`/campos/${id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
        token: (await getToken()) ?? undefined,
      });
      setGuardado(true);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    setBorrando(true);
    setErrorBorrado(undefined);
    try {
      await apiFetch<void>(`/campos/${id}`, {
        method: "DELETE",
        token: (await getToken()) ?? undefined,
      });
      router.push("/campos");
    } catch (e) {
      setErrorBorrado(mensajeDeError(e));
      setBorrando(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="enter">
        <Link
          href="/campos"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft strokeWidth={1.75} className="size-4" aria-hidden />
          Campos
        </Link>
        <h1 className="mt-3 text-[clamp(2.25rem,4.6vw,3.5rem)] leading-[0.95] font-bold tracking-[-0.045em]">
          {remoto.estado === "ok" ? remoto.data.nombre : "Campo"}
          <br />
          <span className="text-ink-muted">Editar.</span>
        </h1>
      </div>

      {remoto.estado === "cargando" && <Cargando filas={5} etiqueta="Cargando el campo" />}

      {remoto.estado === "error" && (
        <ErrorRemoto
          titulo={remoto.status === 404 ? "No encontramos este campo" : "No pudimos traer el campo"}
          mensaje={remoto.mensaje}
          onReintentar={remoto.status === 404 ? undefined : recargar}
        />
      )}

      {remoto.estado === "ok" && (
        <>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" asChild>
              <Link href={`/campos/${id}/recomendacion`}>Ver qué sembrar</Link>
            </Button>
          </div>
          {guardado && (
            <Alert variant="success" title="Campo guardado">
              Los cambios ya cuentan para la recomendación.
            </Alert>
          )}
          <CampoForm
            campo={remoto.data}
            guardando={guardando}
            errorServidor={error}
            onGuardar={guardar}
            textoGuardar="Guardar cambios"
          />

          <section className="max-w-[820px] border-t border-ink/10 pt-8">
            <h2 className="text-xl leading-6 font-bold tracking-[-0.025em]">Borrar campo</h2>
            {!confirmarBorrado ? (
              <div className="mt-3 flex flex-col items-start gap-3">
                <p className="text-sm leading-5 text-ink-muted">
                  Se borran el campo y todos sus rindes.
                </p>
                <Button variant="danger" size="sm" onClick={() => setConfirmarBorrado(true)}>
                  Borrar campo
                </Button>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                <Alert variant="warning" title={`¿Borrar «${remoto.data.nombre}»?`}>
                  Se borran también sus rindes. No se puede deshacer.
                </Alert>
                {errorBorrado && <Alert variant="danger">{errorBorrado}</Alert>}
                <div className="flex gap-2">
                  <Button variant="danger" onClick={borrar} disabled={borrando}>
                    {borrando ? "Borrando…" : "Borrar campo"}
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirmarBorrado(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
