import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  armarLote,
  filasComoObjetos,
  limpiarNombre,
  parsearCodigo,
  parsearCsv,
  parsearLocalidades,
} from "./ingesta";

const ENCABEZADO =
  "red_id,clave_fuente,campana,localidad,grupo_madurez,epoca,n_entradas_pub,media_pub_kg_ha,valido,motivo,cultivar,clave_cultivar,rinde_kg_ha,indice_pct,sig,fuente";

function fila(codigo: string, cultivar: string, clave: string, rinde: number, sig = "") {
  return `SOYVAR,x,2024/25,PERGAMINO,4L,${codigo},2,4000.0,True,,${cultivar},${clave},${rinde},${(rinde / 40).toFixed(1)},${sig},SoyVar`;
}

describe("parsearCsv", () => {
  it("lee comillas, comas dentro de comillas, CRLF y BOM", () => {
    assert.deepEqual(parsearCsv('﻿a,b\r\n"x, y","di ""hola"""\r\n'), [
      ["a", "b"],
      ["x, y", 'di "hola"'],
    ]);
  });

  it("ignora líneas vacías al final", () => {
    assert.deepEqual(parsearCsv("a,b\n1,2\n\n"), [
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("filasComoObjetos", () => {
  it("falla si falta una columna", () => {
    assert.throws(() => filasComoObjetos([["campana"]]), /Faltan columnas/);
  });

  it("falla si una fila tiene otra cantidad de campos", () => {
    const tabla = parsearCsv(`${ENCABEZADO}\n1,2,3`);
    assert.throws(() => filasComoObjetos(tabla), /fila 2/);
  });
});

describe("parsearCodigo", () => {
  it("código común con dígito de fecha", () => {
    assert.deepEqual(parsearCodigo("22AdM4c1", "2021/22", "4c"), {
      sitio: "AdM",
      ordenFecha: 1,
      sufijo: null,
      epoca: "primera",
      fechaInferida: false,
    });
  });

  it("segunda fecha con letra final", () => {
    const c = parsearCodigo("25PER4L2I", "2024/25", "4L");
    assert.equal(c.epoca, "segunda");
    assert.equal(c.ordenFecha, 2);
    assert.equal(c.sufijo, "I");
  });

  it("sin dígito: primera, marcada como inferida", () => {
    const c = parsearCodigo("25PER4LA", "2024/25", "4L");
    assert.equal(c.epoca, "primera");
    assert.equal(c.fechaInferida, true);
    assert.equal(c.ordenFecha, null);
    assert.equal(c.sufijo, "A");
  });

  it("sitio con dígito, GM 7-8, Ñ y fechas 3 y 4", () => {
    assert.equal(parsearCodigo("209dJ3L1", "2019/20", "3L").sitio, "9dJ");
    assert.equal(parsearCodigo("22SCH7-81", "2021/22", "7-8").ordenFecha, 1);
    assert.equal(parsearCodigo("19VCÑ4c1", "2018/19", "4c").sitio, "VCÑ");
    assert.equal(parsearCodigo("22LCZ4L4", "2021/22", "4L").epoca, "segunda");
    assert.equal(parsearCodigo("20FON3c1L", "2019/20", "3c").sufijo, "L");
  });

  it("falla si el año no es el de la campaña o el GM no está", () => {
    assert.throws(() => parsearCodigo("24PER4L1", "2024/25", "4L"), /campaña/);
    assert.throws(() => parsearCodigo("25PER4L1", "2024/25", "5c"), /patrón/);
  });
});

describe("limpiarNombre", () => {
  it("saca espacios duros y dobles", () => {
    assert.equal(limpiarNombre(" DM 63I64  IPRO "), "DM 63I64 IPRO");
  });
});

describe("armarLote", () => {
  const csv = [
    ENCABEZADO,
    fila("25PER4L1", "DM 40E23 SE", "DM40E23SE", 4200, "+"),
    fila("25PER4L1", "NS 4642", "NS4642", 3800, "a"),
    fila("25PER4L2", "DM 40E23SE", "DM40E23SE", 3000),
    fila("25PER4L2", "NS 4642", "NS4642", 3100),
    // Repetida entre archivos: se descarta.
    fila("25PER4L1", "NS 4642", "NS4642", 3800, "a"),
  ].join("\n");
  const lote = armarLote(filasComoObjetos(parsearCsv(csv)));

  it("deduplica y cuenta", () => {
    assert.equal(lote.filas, 5);
    assert.equal(lote.ensayos.length, 2);
    assert.equal(lote.resultados.length, 4);
    assert.deepEqual(lote.localidades, ["PERGAMINO"]);
  });

  const orden = (codigo: string, clave: string) =>
    lote.resultados.find((r) => r.codigo === codigo && r.clave === clave)?.orden;

  it("recalcula el orden por rinde dentro del ensayo", () => {
    assert.equal(orden("25PER4L1", "DM40E23SE"), 1);
    assert.equal(orden("25PER4L2", "NS4642"), 1);
    assert.equal(orden("25PER4L2", "DM40E23SE"), 2);
  });

  it("guarda sig y la época del código", () => {
    assert.equal(lote.resultados[0].sig, "+");
    assert.equal(lote.resultados[2].sig, null);
    assert.equal(lote.ensayos[1].codigoParseado.epoca, "segunda");
  });

  it("une los nombres de una clave en un cultivar con alias", () => {
    const dm = lote.cultivares.find((c) => c.clave === "DM40E23SE");
    assert.deepEqual(dm?.alias, ["DM 40E23 SE", "DM 40E23SE"]);
  });

  it("falla si la misma fila viene con otro rinde", () => {
    const malo = [ENCABEZADO, fila("25PER4L1", "A", "A", 1), fila("25PER4L1", "A", "A", 2)];
    assert.throws(
      () => armarLote(filasComoObjetos(parsearCsv(malo.join("\n")))),
      /dos rindes distintos/,
    );
  });

  it("falla con un sig desconocido", () => {
    const malo = [ENCABEZADO, fila("25PER4L1", "A", "A", 1, "b")];
    assert.throws(() => armarLote(filasComoObjetos(parsearCsv(malo.join("\n")))), /sig/);
  });
});

describe("parsearLocalidades", () => {
  const ENC = "nombre,provincia,lat,lon,confianza,fuente_geo,revisada,nota";
  it("lee coordenadas, vacíos y revisada", () => {
    const [a, b] = parsearLocalidades(
      `${ENC}\nPERGAMINO,Buenos Aires,-33.9,-60.57,alta,nominatim:x,true,\nAYERZA,,,,baja,,false,"dudosa, ver"`,
    );
    assert.deepEqual(a, {
      nombre: "PERGAMINO",
      provincia: "Buenos Aires",
      lat: -33.9,
      lon: -60.57,
      confianza: "alta",
      fuenteGeo: "nominatim:x",
      revisada: true,
    });
    assert.equal(b.lat, null);
    assert.equal(b.provincia, null);
  });

  it("rechaza coordenadas fuera de la Argentina", () => {
    assert.throws(
      () => parsearLocalidades(`${ENC}\nX,,10,-60,alta,,false,`),
      /Coordenada inválida/,
    );
  });
});
