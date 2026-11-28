import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AjustesRecomendacion } from "@boilerplate/types";
import {
  ajustar,
  ambienteDelCampo,
  distanciaKm,
  recomendar,
  ultimasCampanas,
  type EnsayoMotor,
  type EntradaMotor,
} from "./motor";

// Campo sintético en Pergamino. Los ensayos están en 4 localidades a menos de
// 60 km, en 3 campañas. Cultivar A: rinde = 0 + 1,2·media (sensible); B: rinde
// = 1000 + 0,7·media (estable). Se cruzan en media = 2000.
const CAMPO = { lat: -33.9, lon: -60.57 };
const LOCS = [
  { localidad: "PERGAMINO", lat: -33.9, lon: -60.57 },
  { localidad: "ROJAS", lat: -34.2, lon: -60.73 },
  { localidad: "SALTO", lat: -34.29, lon: -60.25 },
  { localidad: "ARROYO DULCE", lat: -34.1, lon: -60.4 },
];
const CAMPANAS = ["2019/20", "2020/21", "2021/22"];

function ensayos(gm = "4L"): EnsayoMotor[] {
  const out: EnsayoMotor[] = [];
  CAMPANAS.forEach((campana, ci) => {
    LOCS.forEach((l, li) => {
      const media = 2500 + ci * 500 + li * 150;
      out.push({
        codigo: `${campana.slice(-2)}${l.localidad.slice(0, 3)}${gm}1`,
        campana,
        localidad: l.localidad,
        confianzaUbicacion: "alta",
        lat: l.lat,
        lon: l.lon,
        grupoMadurez: gm,
        epoca: "primera",
        mediaKgHa: media,
        fechaInferida: false,
        resultados: [
          { clave: "A", cultivar: "Alfa 4", rindeKgHa: 1.2 * media, sig: "+" },
          { clave: "B", cultivar: "Beta 4", rindeKgHa: 1000 + 0.7 * media, sig: null },
          // Un tercero con un ensayo con "a", para que haya dato de significancia.
          ...(li === 0 && ci === 2
            ? [{ clave: "N", cultivar: "Nuevo 4", rindeKgHa: media, sig: "a" as const }]
            : []),
        ],
      });
    });
  });
  return out;
}

const AJUSTES: AjustesRecomendacion = {
  campanas: 5,
  radioKm: 150,
  gruposMadurez: ["4L"],
  elegirPor: "rinde",
};

function entrada(over: Partial<EntradaMotor> = {}): EntradaMotor {
  return {
    campo: {
      ...CAMPO,
      rindes: [
        { campana: "2020/21", epoca: "primera", rindeKgHa: 3000 },
        { campana: "2021/22", epoca: "primera", rindeKgHa: 3500 },
      ],
    },
    epoca: "primera",
    ajustes: AJUSTES,
    precioUsdT: 300,
    ensayos: ensayos(),
    versionDatos: "test",
    ...over,
  };
}

describe("ajustar", () => {
  it("recupera una recta exacta, con R² 1 e intervalo de ancho 0", () => {
    const r = ajustar([1000, 2000, 3000, 4000], [1500, 2500, 3500, 4500], 2500)!;
    assert.ok(Math.abs(r.a - 500) < 1e-9);
    assert.ok(Math.abs(r.b - 1) < 1e-9);
    assert.equal(r.r2, 1);
    assert.ok(Math.abs(r.y0 - 3000) < 1e-9);
    assert.ok(Math.abs(r.intervalo[1] - r.intervalo[0]) < 1e-6);
  });

  it("con ruido el intervalo crece lejos del centro", () => {
    const xs = [2000, 2500, 3000, 3500, 4000];
    const ys = [2100, 2450, 3100, 3400, 4050];
    const centro = ajustar(xs, ys, 3000)!;
    const lejos = ajustar(xs, ys, 5000)!;
    assert.ok(lejos.intervalo[1] - lejos.intervalo[0] > centro.intervalo[1] - centro.intervalo[0]);
    assert.ok(centro.r2 > 0.9 && centro.r2 < 1);
  });

  it("sin 3 puntos o con todas las x iguales no hay recta", () => {
    assert.equal(ajustar([1, 2], [1, 2], 1), null);
    assert.equal(ajustar([3, 3, 3], [1, 2, 3], 3), null);
  });
});

describe("distanciaKm", () => {
  it("Pergamino a Rosario son unos 100 km", () => {
    const d = distanciaKm(-33.89, -60.57, -32.95, -60.65);
    assert.ok(d > 100 && d < 110, String(d));
  });
});

describe("ultimasCampanas", () => {
  it("toma las últimas N con datos, aunque falten años en el medio", () => {
    const e = ["2017/18", "2021/22", "2024/25", "2021/22", "2019/20"].map((campana) => ({
      campana,
    }));
    assert.deepEqual(ultimasCampanas(e, 3), ["2024/25", "2021/22", "2019/20"]);
  });
});

describe("ambienteDelCampo", () => {
  it("empareja por campaña: mediana de rinde/media por la media general", () => {
    const x0 = ambienteDelCampo(
      [
        { campana: "2020/21", rindeKgHa: 3000 },
        { campana: "2021/22", rindeKgHa: 3600 },
      ],
      [
        { campana: "2020/21", mediaKgHa: 3000 },
        { campana: "2021/22", mediaKgHa: 4000 },
        { campana: "2019/20", mediaKgHa: 2000 },
      ],
    )!;
    // r = 1 y 0,9 → mediana 0,95; media general 3000 → 2850.
    assert.equal(x0.metodo, "emparejado_por_campana");
    assert.ok(Math.abs(x0.kgHa - 2850) < 1e-9);
    assert.equal(x0.promedioSimpleKgHa, 3300);
  });

  it("sin campañas en común usa el promedio simple", () => {
    const x0 = ambienteDelCampo(
      [{ campana: "2010/11", rindeKgHa: 3000 }],
      [{ campana: "2020/21", mediaKgHa: 3500 }],
    )!;
    assert.equal(x0.metodo, "promedio_simple");
    assert.equal(x0.kgHa, 3000);
  });
});

describe("recomendar", () => {
  it("null si el campo no tiene rindes de la época", () => {
    assert.equal(recomendar(entrada({ epoca: "segunda" })), null);
  });

  it("ordena por rinde esperado en x₀ y cada número cierra con la recta", () => {
    const r = recomendar(entrada())!;
    const g = r.grupos[0];
    assert.equal(g.estado, "ok");
    assert.equal(g.nLocalidades, 4);
    assert.equal(g.nEnsayos, 12);
    assert.deepEqual(g.campanasUsadas, ["2021/22", "2020/21", "2019/20"]);
    // x₀ por encima de 2000: gana el sensible.
    assert.ok(r.x0.kgHa > 2000);
    assert.deepEqual(
      g.ranking.map((c) => c.cultivar),
      ["Alfa 4", "Beta 4"],
    );
    const [a, b] = g.ranking;
    assert.ok(Math.abs(a.b! - 1.2) < 1e-9 && Math.abs(a.a!) < 1e-6);
    assert.ok(Math.abs(b.b! - 0.7) < 1e-9 && Math.abs(b.a! - 1000) < 1e-6);
    assert.equal(a.rindeEsperadoKgHa, Math.round(1.2 * r.x0.kgHa));
    assert.equal(a.nEnsayos, 12);
    assert.equal(a.ensayos.length, 12);
    assert.equal(a.nCampanas, 3);
    assert.ok(Math.abs(a.margenUsdHa! - ((1.2 * r.x0.kgHa * 300) / 1000 - 59.5)) < 1e-6);
  });

  it("los que no llegan a 5 ensayos y 2 campañas van a datos insuficientes", () => {
    const g = recomendar(entrada())!.grupos[0];
    assert.deepEqual(
      g.datosInsuficientes.map((c) => c.cultivar),
      ["Nuevo 4"],
    );
    assert.equal(g.datosInsuficientes[0].rindeEsperadoKgHa, null);
  });

  it("grupo líder: sólo cuentan los ensayos con alguna 'a'", () => {
    const a = recomendar(entrada())!.grupos[0].ranking[0];
    assert.deepEqual(a.grupoLider, { enLider: 1, conDato: 1 });
  });

  it("con radio chico hay menos de 3 localidades y no da ranking", () => {
    const g = recomendar(entrada({ ajustes: { ...AJUSTES, radioKm: 30 } }))!.grupos[0];
    assert.equal(g.estado, "pocas_localidades");
    assert.equal(g.ranking.length, 0);
  });

  it("un GM sin ensayos cercanos queda sin_ensayos", () => {
    const g = recomendar(entrada({ ajustes: { ...AJUSTES, gruposMadurez: ["6c"] } }))!.grupos[0];
    assert.equal(g.estado, "sin_ensayos");
  });

  it("marca extrapolación si x₀ cae fuera del rango de medias", () => {
    const campo = {
      ...CAMPO,
      rindes: [{ campana: "2021/22", epoca: "primera" as const, rindeKgHa: 9000 }],
    };
    const a = recomendar(entrada({ campo }))!.grupos[0].ranking[0];
    assert.equal(a.extrapolacion, true);
  });

  it("detecta que el primero cambia con x₀ ±15 % cerca del cruce", () => {
    // x₀ en 2000 exacto (cruce de las rectas): con -15 % gana B, con +15 % A.
    const campo = {
      ...CAMPO,
      rindes: [{ campana: "2010/11", epoca: "primera" as const, rindeKgHa: 2000 }],
    };
    const r = recomendar(entrada({ campo }))!;
    const s = r.grupos[0].sensibilidad;
    assert.equal(r.x0.metodo, "promedio_simple");
    assert.equal(s.primeroCambia, true);
    assert.equal(s.primeroConMenos15, "Beta 4");
    assert.equal(s.primeroConMas15, "Alfa 4");
    assert.ok(r.avisos.some((a) => a.includes("promedio simple")));
  });

  it("usa las últimas N campañas con datos del GM", () => {
    const g = recomendar(entrada({ ajustes: { ...AJUSTES, campanas: 5 } }))!.grupos[0];
    assert.equal(g.campanasUsadas!.length, 3);
    const dos = recomendar(
      entrada({ ajustes: { ...AJUSTES, campanas: 5 }, ensayos: ensayos().slice(4) }),
    )!.grupos[0];
    assert.deepEqual(dos.campanasUsadas, ["2021/22", "2020/21"]);
  });

  it("es determinista", () => {
    assert.deepEqual(recomendar(entrada()), recomendar(entrada()));
  });
});
