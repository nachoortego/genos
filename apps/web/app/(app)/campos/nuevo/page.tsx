"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Campo, CampoInput } from "@boilerplate/types";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { mensajeDeError } from "@/lib/use-api";
import { CampoForm } from "@/components/campo-form";

export default function NuevoCampoPage() {
  const { getToken } = useAuth();
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string>();

  const guardar = async (input: CampoInput) => {
    setGuardando(true);
    setError(undefined);
    try {
      const campo = await apiFetch<Campo>("/campos", {
        method: "POST",
        body: JSON.stringify(input),
        token: (await getToken()) ?? undefined,
      });
      router.push(`/campos/${campo.id}/recomendacion`);
    } catch (e) {
      setError(mensajeDeError(e));
      setGuardando(false);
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
          Cargá un campo.
          <br />
          <span className="text-ink-muted">Dónde está y cuánto rinde.</span>
        </h1>
        <p className="mt-4 max-w-[56ch] text-lg leading-snug font-medium tracking-[-0.01em]">
          Con las coordenadas buscamos los ensayos cercanos. Con tus rindes ubicamos el ambiente de
          tu campo entre esos ensayos.
        </p>
      </div>
      <CampoForm
        guardando={guardando}
        errorServidor={error}
        onGuardar={guardar}
        textoGuardar="Guardar campo"
      />
    </div>
  );
}
