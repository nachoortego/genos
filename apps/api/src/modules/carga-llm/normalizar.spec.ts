import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SalidaLlm, RindeLlm } from "./esquema";
import {
  aKgHa,
  cumpleEsquema,
  normalizar,
  normalizarCampana,
  normalizarCoordenadas,
  normalizarNombre,
  normalizarRinde,
} from "./normalizar";

const vacia: SalidaLlm = {
  nombre: null,
  lat: null,
  lon: null,
  citaCoordenadas: null,
  rindes: [],
  dudas: [],
};
const rinde = (r: Partial<RindeLlm>): RindeLlm => ({
  campanaTexto: "2023/24",
  epoca: "primera",
  valor: 3500,
  unidad: "kg/ha",
  cita: "",
  ...r,
});
const codigos = (avisos: { codigo: string }[]) => avisos.map((a) => a.codigo);

describe("normalizarNombre", () => {
  it("recorta espacios y colapsa los internos", () => {
    assert.deepEqual(normalizarNombre("  La   Loma  "), { nombre: "La Loma" });
  });
  it("vacío pasa a null", () => {
    assert.deepEqual(normalizarNombre("   "), { nombre: null });
  });
  it("más de 80 caracteres se recorta con aviso", () => {
    const n = normalizarNombre("x".repeat(100));
    assert.equal(n.nombre?.length, 80);
    assert.equal(n.aviso?.codigo, "nombre_recortado");
  });
});

describe("normalizarCoordenadas", () => {
  it("dentro de la Argentina quedan", () => {
    assert.deepEqual(normalizarCoordenadas(-33.9, -60.6), { lat: -33.9, lon: -60.6 });
  });
  it("invertidas se invierten", () => {
    const c = normalizarCoordenadas(-60.6, -33.9);
    assert.equal(c.lat, -33.9);
    assert.equal(c.lon, -60.6);
    assert.equal(c.aviso?.codigo, "coordenadas_corregidas");
  });
  it("sin signo se niegan", () => {
    const c = normalizarCoordenadas(33.9, 60.6);
    assert.deepEqual([c.lat, c.lon], [-33.9, -60.6]);
    assert.equal(c.aviso?.codigo, "coordenadas_corregidas");
  });
  it("fuera de la región no se cargan", () => {
    const c = normalizarCoordenadas(40.4, -3.7);
    assert.deepEqual([c.lat, c.lon], [null, null]);
    assert.equal(c.aviso?.codigo, "coordenadas_fuera");
    assert.match(c.aviso!.mensaje, /40,4/);
  });
  it("en la Argentina pero fuera de Santa Fe y Buenos Aires no se cargan", () => {
    const c = normalizarCoordenadas(-38.95, -68.06); // Neuquén
    assert.deepEqual([c.lat, c.lon], [null, null]);
    assert.equal(c.aviso?.codigo, "coordenadas_fuera");
  });
  it("si falta una, quedan las dos en null", () => {
    const c = normalizarCoordenadas(-33.9, null);
    assert.deepEqual([c.lat, c.lon], [null, null]);
    assert.ok(c.aviso);
  });
});

describe("normalizarCampana", () => {
  for (const [texto, esperado] of [
    ["2023/24", "2023/24"],
    ["23/24", "2023/24"],
    ["2023-24", "2023/24"],
    ["2023/2024", "2023/24"],
    ["campaña 2023-2024", "2023/24"],
    ["99/00", "1999/00"],
  ] as const) {
    it(`"${texto}" → ${esperado}`, () => assert.equal(normalizarCampana(texto), esperado));
  }
  for (const texto of ["2024", "campaña 24", "2023/25", "la última"]) {
    it(`"${texto}" no se resuelve`, () => assert.equal(normalizarCampana(texto), null));
  }
});

describe("aKgHa", () => {
  it("convierte qq/ha y t/ha", () => {
    assert.equal(aKgHa(38.5, "qq/ha")?.kgHa, 3850);
    assert.equal(aKgHa(2.9, "t/ha")?.kgHa, 2900);
  });
  it("sin unidad supone por la magnitud", () => {
    assert.deepEqual(aKgHa(3200, "desconocida"), { kgHa: 3200, supuesta: "kg/ha" });
    assert.deepEqual(aKgHa(32, "desconocida"), { kgHa: 3200, supuesta: "qq/ha" });
    assert.deepEqual(aKgHa(3.2, "desconocida"), { kgHa: 3200, supuesta: "t/ha" });
    assert.equal(aKgHa(500, "desconocida"), null);
  });
});

describe("normalizarRinde", () => {
  it("convierte con aviso y normaliza la campaña", () => {
    const n = normalizarRinde(rinde({ campanaTexto: "2023-2024", valor: 38.5, unidad: "qq/ha" }));
    assert.deepEqual(n.rinde, { campana: "2023/24", epoca: "primera", rindeKgHa: 3850 });
    assert.deepEqual(codigos(n.avisos), ["campana_normalizada", "unidad_convertida"]);
    assert.match(n.avisos[1].mensaje, /38,5 qq\/ha.*3\.850 kg\/ha/);
  });
  it("23/24 es la misma campaña escrita corta: sin aviso", () => {
    const n = normalizarRinde(rinde({ campanaTexto: "23/24" }));
    assert.equal(n.rinde?.campana, "2023/24");
    assert.deepEqual(n.avisos, []);
  });
  it("unidad supuesta lleva aviso", () => {
    const n = normalizarRinde(rinde({ valor: 35, unidad: "desconocida" }));
    assert.equal(n.rinde?.rindeKgHa, 3500);
    assert.deepEqual(codigos(n.avisos), ["unidad_supuesta"]);
  });
  it("campaña ambigua no se carga", () => {
    const n = normalizarRinde(rinde({ campanaTexto: "2024", epoca: null, valor: 900 }));
    assert.equal(n.rinde, null);
    assert.deepEqual(codigos(n.avisos), ["campana_ambigua"]);
    assert.match(n.avisos[0].mensaje, /"2024"/);
  });
  it("sin época no se carga y el mensaje trae campaña y valor", () => {
    const n = normalizarRinde(rinde({ epoca: null, valor: 3100 }));
    assert.equal(n.rinde, null);
    assert.equal(n.avisos[0].codigo, "epoca_faltante");
    assert.match(n.avisos[0].mensaje, /2023\/24.*3\.100/);
  });
  it("fuera de 1 a 10.000 se descarta", () => {
    const n = normalizarRinde(rinde({ valor: 150, unidad: "qq/ha" }));
    assert.equal(n.rinde, null);
    assert.equal(n.avisos[0].codigo, "descartado");
  });
  it("una campaña que todavía no se cosechó se descarta", () => {
    const n = normalizarRinde(rinde({ campanaTexto: "2026/27" }), new Date("2026-11-28"));
    assert.equal(n.rinde, null);
    assert.equal(n.avisos[0].codigo, "descartado");
    assert.match(n.avisos[0].mensaje, /2025\/26/);
  });
  it("raro para soja se carga con aviso", () => {
    const n = normalizarRinde(rinde({ valor: 7200 }));
    assert.equal(n.rinde?.rindeKgHa, 7200);
    assert.deepEqual(codigos(n.avisos), ["fuera_de_rango"]);
  });
});

describe("cumpleEsquema", () => {
  it("acepta la salida vacía", () => assert.ok(cumpleEsquema(vacia)));
  it("rechaza tipos, enums y números no finitos", () => {
    assert.equal(cumpleEsquema(null), false);
    assert.equal(cumpleEsquema({ ...vacia, lat: "33" }), false);
    assert.equal(cumpleEsquema({ ...vacia, dudas: undefined }), false);
    assert.equal(cumpleEsquema({ ...vacia, rindes: [rinde({ unidad: "kg" as never })] }), false);
    assert.equal(
      cumpleEsquema({ ...vacia, rindes: [rinde({ epoca: "tercera" as never })] }),
      false,
    );
    assert.equal(cumpleEsquema({ ...vacia, rindes: [rinde({ valor: Number.NaN })] }), false);
  });
});

describe("normalizar", () => {
  it("salida vacía da aviso sin_datos", () => {
    const r = normalizar(vacia);
    assert.deepEqual(r.borrador, { nombre: null, lat: null, lon: null, rindes: [] });
    assert.deepEqual(codigos(r.avisos), ["sin_datos"]);
  });
  it("duplicados: queda el primero", () => {
    const r = normalizar({
      ...vacia,
      rindes: [rinde({ valor: 3000 }), rinde({ campanaTexto: "23/24", valor: 3400 })],
    });
    assert.deepEqual(r.borrador.rindes, [
      { campana: "2023/24", epoca: "primera", rindeKgHa: 3000 },
    ]);
    assert.deepEqual(codigos(r.avisos), ["duplicado"]);
  });
  it("las dudas del modelo pasan a avisos generales", () => {
    const r = normalizar({ ...vacia, nombre: "X", dudas: ["  No sé  qué lote es "] });
    assert.deepEqual(r.avisos, [{ dato: "general", codigo: "duda", mensaje: "No sé qué lote es" }]);
  });

  // Texto sintético de la sección 5.1 de la especificación, con la salida que
  // devolvería el modelo.
  it("texto de prueba de la especificación", () => {
    const r = normalizar({
      nombre: "La Tranquera 3",
      lat: -33.6833,
      lon: -61.2,
      citaCoordenadas: "33° 41' S, 61° 12' O",
      rindes: [
        {
          campanaTexto: "23/24",
          epoca: "primera",
          valor: 38.5,
          unidad: "qq/ha",
          cita: "Soja 1ra 23/24: 38,5 qq/ha",
        },
        {
          campanaTexto: "23/24",
          epoca: "segunda",
          valor: 2.9,
          unidad: "t/ha",
          cita: "Soja de 2da 23/24: 2,9 t/ha",
        },
        {
          campanaTexto: "22/23",
          epoca: "primera",
          valor: 3100,
          unidad: "kg/ha",
          cita: "Campaña 22/23 primera 3100 kg",
        },
        {
          campanaTexto: "2024",
          epoca: null,
          valor: 900,
          unidad: "desconocida",
          cita: "La de 2024 … dio 900",
        },
      ],
      dudas: [],
    });
    assert.equal(r.borrador.nombre, "La Tranquera 3");
    assert.ok(Math.abs(r.borrador.lat! + 33.683) < 0.001);
    assert.equal(r.borrador.lon, -61.2);
    assert.deepEqual(r.borrador.rindes, [
      { campana: "2023/24", epoca: "primera", rindeKgHa: 3850 },
      { campana: "2023/24", epoca: "segunda", rindeKgHa: 2900 },
      { campana: "2022/23", epoca: "primera", rindeKgHa: 3100 },
    ]);
    const ambigua = r.avisos.filter((a) => a.codigo === "campana_ambigua");
    assert.equal(ambigua.length, 1);
    assert.equal(ambigua[0].epoca, undefined);
    assert.equal(r.avisos.filter((a) => a.codigo === "unidad_convertida").length, 2);
  });
});
