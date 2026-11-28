"use client";

import { useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { FileUp, X } from "lucide-react";
import type { ExtraccionCampo } from "@boilerplate/types";
import { useAuth } from "@/lib/auth-context";
import { ApiError, apiFetch } from "@/lib/api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Segmented } from "@/components/ui/segmented";
import { inputBase } from "@/components/ui/input";
import { cn } from "cn";

// Igual que la API (apps/api/src/modules/carga-llm/archivos.ts).
const ACCEPT = ".txt,.csv,.xlsx,.pdf,.jpg,.jpeg,.png,.webp";
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_CARACTERES = 50_000;

type Modo = "texto" | "archivo";

/** Resumen en una línea de lo que se completó. */
export function resumenExtraccion(r: ExtraccionCampo): string {
  const partes: string[] = [];
  if (r.borrador.nombre) partes.push("el nombre");
  if (r.borrador.lat !== null) partes.push("las coordenadas");
  const n = r.borrador.rindes.length;
  if (n) partes.push(n === 1 ? "1 rinde" : `${n} rindes`);
  const lista =
    partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}` : partes[0];
  const hayAvisos = r.avisos.some((a) => a.codigo !== "sin_datos");
  return `Completamos ${lista}.${hayAvisos ? " Revisá los avisos antes de guardar." : " Revisalo antes de guardar."}`;
}

function mensaje(e: unknown): string {
  if (e instanceof ApiError) {
    // La API ya manda el mensaje en la voz de Genos para estos casos.
    if ([400, 413, 415, 502, 503].includes(e.status)) return e.message;
    if (e.status === 429)
      return "Mandaste muchos documentos seguidos. Esperá un minuto y probá de nuevo.";
    return "No pudimos leer el documento. Probá de nuevo o cargá los datos a mano.";
  }
  return "No hay conexión con la API. Revisá tu conexión y probá de nuevo.";
}

const tamano = (b: number) =>
  b < 1024 * 1024
    ? `${Math.max(1, Math.round(b / 1024))} KB`
    : `${(b / 1024 / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;

/**
 * Panel para pegar un texto o subir un archivo y que un modelo de OpenAI
 * proponga el campo. No guarda nada: devuelve el borrador a la página, que
 * precarga el formulario (docs/especificacion-carga-llm.md, sección 6).
 */
export function CargaAsistida({
  onExtraido,
  onCerrar,
}: {
  onExtraido: (r: ExtraccionCampo) => void;
  onCerrar: () => void;
}) {
  const { getToken } = useAuth();
  const id = useId();
  const inputArchivo = useRef<HTMLInputElement>(null);
  const [modo, setModo] = useState<Modo>("texto");
  const [texto, setTexto] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [acepto, setAcepto] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [estado, setEstado] = useState<
    { tipo: "listo" } | { tipo: "leyendo" } | { tipo: "error"; mensaje: string } | { tipo: "vacio" }
  >({ tipo: "listo" });

  const problemaLocal =
    modo === "texto"
      ? texto.length > MAX_CARACTERES
        ? `El texto puede tener hasta ${MAX_CARACTERES.toLocaleString("es-AR")} caracteres.`
        : null
      : archivo && archivo.size > MAX_BYTES
        ? "El archivo puede tener hasta 10 MB."
        : null;
  const hayContenido = modo === "texto" ? texto.trim() !== "" : archivo !== null;
  const leyendo = estado.tipo === "leyendo";
  const puedeEnviar = hayContenido && acepto && !problemaLocal && !leyendo;

  // El consentimiento vale para un contenido: si cambia, se vuelve a pedir.
  const elegir = (f: File | undefined) => {
    setArchivo(f ?? null);
    setAcepto(false);
    setEstado({ tipo: "listo" });
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setArrastrando(false);
    elegir(e.dataTransfer.files[0]);
  };

  const enviar = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!puedeEnviar) return;
    setEstado({ tipo: "leyendo" });
    const datos = new FormData();
    if (modo === "texto") datos.append("texto", texto);
    else datos.append("archivo", archivo!);
    try {
      const r = await apiFetch<ExtraccionCampo>("/campos/extraer", {
        method: "POST",
        body: datos,
        token: (await getToken()) ?? undefined,
      });
      // El consentimiento se pide en cada envío.
      setAcepto(false);
      if (r.avisos.some((a) => a.codigo === "sin_datos")) {
        setEstado({ tipo: "vacio" });
        return;
      }
      setEstado({ tipo: "listo" });
      onExtraido(r);
    } catch (err) {
      // Se puede reintentar con el mismo contenido y el mismo consentimiento.
      setEstado({ tipo: "error", mensaje: mensaje(err) });
    }
  };

  return (
    <Card className="enter-glass" style={{ "--i": 1 } as React.CSSProperties}>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl leading-6 font-bold tracking-[-0.025em]">
              Cargar desde un archivo o texto
            </h2>
            <p className="mt-1 max-w-[62ch] text-sm leading-5 text-ink-muted">
              Pegá una planilla, un mail o tus notas, o subí un CSV, un Excel, un PDF o una foto. Te
              proponemos el campo y vos lo revisás antes de guardarlo.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Cerrar la carga desde un archivo o texto"
            onClick={onCerrar}
          >
            <X strokeWidth={1.75} aria-hidden />
          </Button>
        </div>

        <Segmented<Modo>
          nombre={`${id}-modo`}
          opciones={[
            { valor: "texto", texto: "Pegar texto" },
            { valor: "archivo", texto: "Subir archivo" },
          ]}
          valor={modo}
          onChange={(m) => {
            setModo(m);
            setAcepto(false);
            setEstado({ tipo: "listo" });
          }}
        />

        {modo === "texto" ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-texto`} className="text-sm leading-5 font-medium">
              Texto
            </label>
            <textarea
              id={`${id}-texto`}
              value={texto}
              rows={8}
              disabled={leyendo}
              aria-invalid={problemaLocal ? true : undefined}
              aria-describedby={`${id}-texto-help`}
              onChange={(e) => {
                setTexto(e.target.value);
                setAcepto(false);
                setEstado({ tipo: "listo" });
              }}
              className={cn(inputBase, "h-auto min-h-40 resize-y py-3 leading-6")}
            />
            <span
              id={`${id}-texto-help`}
              className={cn(
                "text-[13px] leading-[18px]",
                problemaLocal ? "font-medium text-danger" : "text-ink-muted",
              )}
            >
              {problemaLocal ??
                `${texto.length.toLocaleString("es-AR")} de ${MAX_CARACTERES.toLocaleString("es-AR")} caracteres.`}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm leading-5 font-medium" id={`${id}-archivo-label`}>
              Archivo
            </span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setArrastrando(true);
              }}
              onDragLeave={() => setArrastrando(false)}
              onDrop={onDrop}
              className={cn(
                "pane flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-ink/10 px-6 py-8 text-center transition-colors",
                arrastrando && "border-[var(--primary)]/50 bg-white/70",
              )}
            >
              <FileUp strokeWidth={1.5} className="size-7 text-ink-muted" aria-hidden />
              {archivo ? (
                <p className="text-sm leading-5">
                  <span className="font-medium">{archivo.name}</span>{" "}
                  <span className="num text-ink-muted">· {tamano(archivo.size)}</span>
                </p>
              ) : (
                <p className="text-sm leading-5 text-ink-muted">
                  Arrastralo acá o elegilo desde tu compu.
                </p>
              )}
              <input
                ref={inputArchivo}
                type="file"
                accept={ACCEPT}
                className="sr-only"
                aria-labelledby={`${id}-archivo-label`}
                disabled={leyendo}
                onChange={(e) => elegir(e.target.files?.[0])}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={leyendo}
                onClick={() => inputArchivo.current?.click()}
              >
                {archivo ? "Elegir otro archivo" : "Elegir archivo"}
              </Button>
            </div>
            <span
              className={cn(
                "text-[13px] leading-[18px]",
                problemaLocal ? "font-medium text-danger" : "text-ink-muted",
              )}
            >
              {problemaLocal ?? "CSV, Excel (.xlsx), PDF o foto (JPG, PNG o WebP), hasta 10 MB."}
            </span>
          </div>
        )}

        <Alert variant="info" title="Lo lee un modelo de OpenAI">
          Para leer el documento lo mandamos a OpenAI. Mandamos sólo esto, no tus otros campos ni
          tus datos de cuenta, y Genos no guarda el documento.
        </Alert>

        <label className="flex cursor-pointer items-start gap-3 text-sm leading-5">
          <input
            type="checkbox"
            checked={acepto}
            disabled={leyendo}
            onChange={(e) => setAcepto(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--primary)]"
          />
          Entiendo y quiero enviarlo.
        </label>

        {estado.tipo === "error" && (
          <Alert
            variant="danger"
            title="No pudimos leer el documento"
            action={
              <Button type="button" variant="secondary" size="sm" onClick={() => enviar()}>
                Reintentar
              </Button>
            }
          >
            {estado.mensaje}
          </Alert>
        )}
        {estado.tipo === "vacio" && (
          <Alert variant="warning" title="No encontramos datos">
            No encontramos datos de un campo en lo que mandaste. Probá con otro archivo o cargalo a
            mano.
          </Alert>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!puedeEnviar}>
            {leyendo ? "Leyendo el documento…" : "Extraer datos"}
          </Button>
          {leyendo && (
            <span className="text-sm leading-5 text-ink-muted" role="status">
              Puede tardar unos segundos, a veces más.
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
