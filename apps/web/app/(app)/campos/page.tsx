"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import type { Campo } from "@boilerplate/types";
import { useApi } from "@/lib/use-api";
import { fmtCampana, fmtCoord } from "@/lib/formato";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Isotipo } from "@/components/logo";
import { Cargando, ErrorRemoto } from "@/components/estado";

function resumenRindes(campo: Campo): string {
  const primera = campo.rindes.filter((r) => r.epoca === "primera").length;
  const segunda = campo.rindes.filter((r) => r.epoca === "segunda").length;
  const partes = [];
  if (primera) partes.push(`${primera} de primera`);
  if (segunda) partes.push(`${segunda} de segunda`);
  return partes.length ? partes.join(" y ") : "Sin rindes";
}

function rangoCampanas(campo: Campo): string {
  if (!campo.rindes.length) return "—";
  const campanas = campo.rindes.map((r) => r.campana).toSorted();
  const desde = fmtCampana(campanas[0]);
  const hasta = fmtCampana(campanas[campanas.length - 1]);
  return desde === hasta ? desde : `${desde} a ${hasta}`;
}

export default function CamposPage() {
  const { remoto, recargar } = useApi<Campo[]>("/campos");

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-[36px] leading-[42px] font-semibold tracking-[-0.02em]">Campos</h1>
        <p className="mt-2 max-w-[60ch] text-ink-muted">
          Cada campo es un ambiente: coordenadas y rindes propios por campaña. Si un campo tiene dos
          ambientes distintos, cargalos por separado.
        </p>
      </div>

      {remoto.estado === "cargando" && <Cargando etiqueta="Cargando tus campos" />}

      {remoto.estado === "error" && (
        <ErrorRemoto
          titulo="No pudimos traer tus campos"
          mensaje={remoto.mensaje}
          onReintentar={recargar}
        />
      )}

      {remoto.estado === "ok" && remoto.data.length === 0 && (
        <Card className="flex flex-col items-start gap-4 p-8">
          <Isotipo size={40} />
          <div>
            <h2 className="text-[22px] leading-7 font-semibold tracking-[-0.01em]">
              Todavía no cargaste campos
            </h2>
            <p className="mt-1 max-w-[56ch] text-ink-muted">
              Cargá uno con sus coordenadas y los rindes de soja de tus últimas campañas para ver
              qué cultivares rindieron mejor en ensayos cercanos.
            </p>
          </div>
          <Button variant="accent" asChild>
            <Link href="/campos/nuevo">
              <Plus strokeWidth={1.75} aria-hidden />
              Cargar campo
            </Link>
          </Button>
        </Card>
      )}

      {remoto.estado === "ok" && remoto.data.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border bg-surface-100">
          <table className="w-full border-collapse text-sm leading-5">
            <caption className="sr-only">Tus campos</caption>
            <thead>
              <tr className="bg-surface-200 text-left">
                {["Campo", "Ubicación", "Rindes cargados", "Campañas", ""].map((h, i) => (
                  <th
                    key={i}
                    scope="col"
                    className="num px-3.5 py-2.5 text-xs leading-4 font-medium tracking-[0.08em] whitespace-nowrap text-ink-muted uppercase"
                  >
                    {h || <span className="sr-only">Acciones</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {remoto.data.map((campo) => (
                <tr key={campo.id} className="border-t border-border hover:bg-surface-200">
                  <td className="px-3.5 py-3 font-semibold">
                    <Link href={`/campos/${campo.id}`} className="hover:underline">
                      {campo.nombre}
                    </Link>
                  </td>
                  <td className="num px-3.5 py-3 whitespace-nowrap">
                    {fmtCoord(campo.lat)}, {fmtCoord(campo.lon)}
                  </td>
                  <td className="px-3.5 py-3 whitespace-nowrap">{resumenRindes(campo)}</td>
                  <td className="num px-3.5 py-3 whitespace-nowrap">{rangoCampanas(campo)}</td>
                  <td className="px-3.5 py-2 text-right whitespace-nowrap">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/campos/${campo.id}`}>Editar</Link>
                      </Button>
                      <Button variant="secondary" size="sm" asChild>
                        <Link href={`/campos/${campo.id}/recomendacion`}>Ver recomendación</Link>
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
