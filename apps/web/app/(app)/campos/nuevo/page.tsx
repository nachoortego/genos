"use client";

import { useState } from "react";
import Link from "next/link";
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
      <div>
        <Link href="/campos" className="text-sm font-medium text-link hover:underline">
          Campos
        </Link>
        <h1 className="mt-2 text-[36px] leading-[42px] font-semibold tracking-[-0.02em]">
          Cargar campo
        </h1>
        <p className="mt-2 max-w-[60ch] text-ink-muted">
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
