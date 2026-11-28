"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Campo, CampoInput, EstadoCargaAsistida, ExtraccionCampo } from "@boilerplate/types";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { mensajeDeError, useApi } from "@/lib/use-api";
import { CampoForm } from "@/components/campo-form";
import { CargaAsistida, resumenExtraccion } from "@/components/carga-asistida";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function NuevoCampoPage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string>();
  // La carga asistida sólo aparece si el ambiente tiene la key; si el pedido falla, no se muestra.
  const { remoto: estadoCarga } = useApi<EstadoCargaAsistida>("/campos/extraer/estado");
  const disponible = estadoCarga.estado === "ok" && estadoCarga.data.disponible;
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [extraccion, setExtraccion] = useState<{ n: number; r: ExtraccionCampo } | null>(null);

  const guardar = async (input: CampoInput) => {
    setGuardando(true);
    setError(undefined);
    try {
      const campo = await apiFetch<Campo>("/campos", {
        method: "POST",
        body: JSON.stringify(input),
        token: (await getToken()) ?? undefined,
      });
      router.push(`/campos/${campo.id}`);
    } catch (e) {
      setError(mensajeDeError(e));
      setGuardando(false);
    }
  };

  const onExtraido = (r: ExtraccionCampo) => {
    setExtraccion((prev) => ({ n: (prev?.n ?? 0) + 1, r }));
    setPanelAbierto(false);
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
          Cargar campo
        </h1>
        <p className="mt-4 max-w-[56ch] text-lg leading-snug font-medium tracking-[-0.01em]">
          Con las coordenadas buscamos los ensayos cercanos. Con tus rindes ubicamos el ambiente de
          tu campo entre esos ensayos.
        </p>
      </div>

      {disponible && (
        <div className="flex max-w-[820px] flex-col gap-4">
          {panelAbierto ? (
            <CargaAsistida onExtraido={onExtraido} onCerrar={() => setPanelAbierto(false)} />
          ) : (
            <div>
              <Button type="button" variant="secondary" onClick={() => setPanelAbierto(true)}>
                <Sparkles strokeWidth={1.75} aria-hidden />
                {extraccion
                  ? "Cargar desde otro archivo o texto"
                  : "Cargar desde un archivo o texto"}
              </Button>
            </div>
          )}
          {extraccion && !panelAbierto && (
            <Alert variant="success" title="Precargamos el formulario">
              {resumenExtraccion(extraccion.r)}
            </Alert>
          )}
        </div>
      )}

      <CampoForm
        // Remontar con cada extracción para que tome los valores iniciales.
        key={extraccion?.n ?? 0}
        inicial={extraccion?.r.borrador}
        avisos={extraccion?.r.avisos}
        guardando={guardando}
        errorServidor={error}
        onGuardar={guardar}
        textoGuardar="Guardar campo"
      />
    </div>
  );
}
