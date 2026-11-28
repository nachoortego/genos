"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Campo, CampoInput } from "@boilerplate/types";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { mensajeDeError } from "@/lib/use-api";
import { useCampo } from "@/components/campo-contexto";
import { CampoForm } from "@/components/campo-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function DatosCampoPage() {
  const { campo, recargar } = useCampo();
  const { getToken } = useAuth();
  const router = useRouter();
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
      await apiFetch<Campo>(`/campos/${campo.id}`, {
        method: "PATCH",
        body: JSON.stringify(input),
        token: (await getToken()) ?? undefined,
      });
      setGuardado(true);
      recargar();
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
      await apiFetch<void>(`/campos/${campo.id}`, {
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
    <div className="flex flex-col gap-6">
      {guardado && (
        <Alert variant="success" title="Campo guardado">
          Los cambios ya cuentan para la recomendación.
        </Alert>
      )}
      <CampoForm
        campo={campo}
        guardando={guardando}
        errorServidor={error}
        onGuardar={guardar}
        textoGuardar="Guardar cambios"
      />

      <section className="mt-4 max-w-[820px] border-t border-ink/10 pt-8">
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
            <Alert variant="warning" title={`¿Borrar «${campo.nombre}»?`}>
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
    </div>
  );
}
