import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AjustesRecomendacion, Campo } from "@boilerplate/types";
import { ajustar, distanciaKm, simularRecomendacion, t90 } from "./simulacion";

function campo(lat: number, lon: number, rindes: Campo["rindes"]): Campo {
  return { id: "c", nombre: "x", lat, lon, rindes, createdAt: "", updatedAt: "" };
}

const PERGAMINO = campo(-33.84, -60.62, [
  { campana: "2024/25", epoca: "primera", rindeKgHa: 3900 },
  { campana: "2023/24", epoca: "primera", rindeKgHa: 4000 },
]);
const AJUSTES: AjustesRecomendacion = {
  campanas: 5,
  radioKm: 150,
  gruposMadurez: ["4c", "4L"],
  elegirPor: "ambos",
};

describe("ajustar", () => {
  it("recupera una recta exacta", () => {
    const f = ajustar([1000, 2000, 3000, 4000], [1500, 2400, 3300, 4200], 2500);
    assert.ok(Math.abs(f.b - 0.9) < 1e-9);
    assert.ok(Math.abs(f.a - 600) < 1e-6);
    assert.ok(Math.abs(f.r2 - 1) < 1e-9);
    assert.ok(Math.abs(f.y0 - 2850) < 1e-6);
  });

  it("el intervalo se ensancha lejos del centro de los datos", () => {
    const xs = [2000, 2500, 3000, 3500, 4000, 4500];
    const ys = [2100, 2700, 3000, 3650, 4000, 4700];
    const centro = ajustar(xs, ys, 3250).intervalo;
    const lejos = ajustar(xs, ys, 6000).intervalo;
    assert.ok(lejos[1] - lejos[0] > centro[1] - centro[0]);
  });

  it("t de Student al 0,90", () => {
    assert.equal(t90(1), 3.078);
    assert.equal(t90(500), 1.282);
  });
});

describe("distanciaKm", () => {
  it("Pergamino a Rojas, unos 40 km", () => {
    const d = distanciaKm(-33.89, -60.57, -34.2, -60.73);
    assert.ok(d > 35 && d < 45, String(d));
  });
});

describe("simularRecomendacion", () => {
  it("es determinista", () => {
    assert.deepEqual(
      simularRecomendacion(PERGAMINO, "primera", AJUSTES, 327),
      simularRecomendacion(PERGAMINO, "primera", AJUSTES, 327),
    );
  });

  it("da ranking en la zona núcleo, ordenado por rinde esperado", () => {
    const r = simularRecomendacion(PERGAMINO, "primera", AJUSTES, 327)!;
    const g = r.grupos.find((x) => x.grupoMadurez === "4c")!;
    assert.equal(g.estado, "ok");
    assert.ok(g.ranking.length >= 3);
    for (let i = 1; i < g.ranking.length; i++) {
      assert.ok(g.ranking[i - 1].rindeEsperadoKgHa! >= g.ranking[i].rindeEsperadoKgHa!);
    }
    for (const c of g.ranking) assert.ok(c.nEnsayos >= 5 && c.nCampanas >= 2);
  });

  it("cada cultivar se rastrea hasta ensayos dentro del radio y las campañas", () => {
    const r = simularRecomendacion(PERGAMINO, "primera", AJUSTES, 327)!;
    for (const g of r.grupos) {
      for (const c of [...g.ranking, ...g.datosInsuficientes]) {
        assert.equal(c.ensayos.length, c.nEnsayos);
        for (const e of c.ensayos) {
          assert.ok(e.distanciaKm <= AJUSTES.radioKm);
          assert.ok(e.campana >= "2021/22");
        }
      }
    }
  });

  it("los ajustes cambian el resultado", () => {
    const base = simularRecomendacion(PERGAMINO, "primera", AJUSTES, 327)!;
    const masRadio = simularRecomendacion(PERGAMINO, "primera", { ...AJUSTES, radioKm: 300 }, 327)!;
    const masCampanas = simularRecomendacion(
      PERGAMINO,
      "primera",
      { ...AJUSTES, campanas: 10 },
      327,
    )!;
    assert.ok(masRadio.grupos[0].nEnsayos > base.grupos[0].nEnsayos);
    assert.ok(masCampanas.grupos[0].nEnsayos > base.grupos[0].nEnsayos);
    const otroPrecio = simularRecomendacion(PERGAMINO, "primera", AJUSTES, 400)!;
    assert.notEqual(
      otroPrecio.grupos[0].ranking[0].margenUsdHa,
      base.grupos[0].ranking[0].margenUsdHa,
    );
  });

  it("con menos de 3 localidades en el radio no da ranking", () => {
    const chaco = campo(-26.81, -60.41, [
      { campana: "2024/25", epoca: "primera", rindeKgHa: 2600 },
    ]);
    const r = simularRecomendacion(chaco, "primera", { ...AJUSTES, gruposMadurez: ["6c"] }, 327)!;
    assert.notEqual(r.grupos[0].estado, "ok");
    assert.equal(r.grupos[0].ranking.length, 0);
  });

  it("sin rindes de la época no hay resultado", () => {
    assert.equal(simularRecomendacion(PERGAMINO, "segunda", AJUSTES, 327), null);
  });
});
