import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LISTA_CAMPO_SIMPLE, PRECIOS_CAMPO_SIMPLE, preciosConLista } from "./precios-lista";

type Item = { nombre_recso: string | null; coincidencia: string; precio_usd_bigbag_800kg: number };

describe("precios de Campo Simple", () => {
  const datos = JSON.parse(
    readFileSync(
      join(import.meta.dirname, "../../../data/precios-semilla-camposimple.json"),
      "utf8",
    ),
  ) as { consultado: string; items: Item[] };

  it("son los ítems 'seguro' de data/precios-semilla-camposimple.json", () => {
    const esperado = Object.fromEntries(
      datos.items
        .filter((i) => i.coincidencia === "seguro")
        .map((i) => [i.nombre_recso, i.precio_usd_bigbag_800kg]),
    );
    const web = Object.fromEntries(
      Object.entries(PRECIOS_CAMPO_SIMPLE).map(([c, p]) => [c, p.valor]),
    );
    assert.deepEqual(web, esperado);
    assert.equal(LISTA_CAMPO_SIMPLE.consultado, datos.consultado);
  });

  it("el precio propio le gana a la lista, y la lista se puede apagar", () => {
    const propio = { unidad: "usd_ha", valor: 10, fuente: "yo", fecha: "2026-11-28" } as const;
    assert.equal(preciosConLista({ "DM 40E23 SE": propio }, true)["DM 40E23 SE"].valor, 10);
    assert.equal(preciosConLista({}, true)["DM 40E23 SE"].valor, 940);
    assert.deepEqual(preciosConLista({}, false), {});
  });
});
