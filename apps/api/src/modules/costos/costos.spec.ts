import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cambiosDeOrden,
  costoDePrecio,
  costoSemilla,
  kgEquivalentes,
  kgSemillaHa,
  margen,
  PRECIO_SOJA_REFERENCIA,
  SIEMBRA_REFERENCIA,
  type ParametrosCosto,
} from "./costos";

const cerca = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

const BASE: ParametrosCosto = {
  precioSoja: PRECIO_SOJA_REFERENCIA,
  siembra: SIEMBRA_REFERENCIA,
  tipoSemilla: "fiscalizada",
  usoPropioUsdKg: 0.4,
  preciosPorCultivar: {},
};

describe("kgSemillaHa", () => {
  it("la referencia da 44,8 kg/ha", () => {
    cerca(kgSemillaHa(SIEMBRA_REFERENCIA), 44.8);
  });

  it("el peso de mil semillas y el logro cambian los kg", () => {
    cerca(kgSemillaHa({ plantasM2: 28, pesoMilSemillasG: 190, logroPct: 100 }), 53.2);
    cerca(kgSemillaHa({ plantasM2: 28, pesoMilSemillasG: 160, logroPct: 80 }), 56);
  });
});

describe("costoDePrecio", () => {
  it("por kg, por bolsa de 800 kg y por ha", () => {
    cerca(costoDePrecio({ unidad: "usd_kg", valor: 1.2, fuente: "x", fecha: "" }, 44.8), 53.76);
    cerca(
      costoDePrecio(
        { unidad: "usd_bolsa", valor: 960, kgPorBolsa: 800, fuente: "x", fecha: "" },
        44.8,
      ),
      53.76,
    );
    cerca(costoDePrecio({ unidad: "usd_ha", valor: 50, fuente: "x", fecha: "" }, 99), 50);
  });
});

describe("costoSemilla", () => {
  it("sin precio del cultivar usa la referencia regional de la época", () => {
    const c = costoSemilla("A", "primera", BASE);
    assert.equal(c.fuente, "referencia_regional");
    cerca(c.usdHa, 59.5);
    cerca(costoSemilla("A", "segunda", BASE).usdHa, 68);
  });

  it("la referencia se escala con los kg que pide la siembra", () => {
    const c = costoSemilla("A", "primera", {
      ...BASE,
      siembra: { plantasM2: 28, pesoMilSemillasG: 160, logroPct: 80 },
    });
    cerca(c.usdHa, 59.5 * (56 / 44.8));
  });

  it("con precio del cultivar usa ese precio", () => {
    const c = costoSemilla("A", "primera", {
      ...BASE,
      preciosPorCultivar: {
        A: { unidad: "usd_kg", valor: 1, fuente: "Lista", fecha: "2026-11-28" },
      },
    });
    assert.equal(c.fuente, "cultivar");
    cerca(c.usdHa, 44.8);
    assert.equal(costoSemilla("B", "primera", BASE).fuente, "referencia_regional");
  });

  it("la semilla de uso propio ignora la lista y la referencia", () => {
    const c = costoSemilla("A", "primera", {
      ...BASE,
      tipoSemilla: "uso_propio",
      preciosPorCultivar: { A: { unidad: "usd_kg", valor: 9, fuente: "x", fecha: "" } },
    });
    assert.equal(c.fuente, "uso_propio");
    cerca(c.usdHa, 0.4 * 44.8);
  });
});

describe("margen", () => {
  it("rinde por precio menos semilla, con su rango", () => {
    const m = margen(3500, [3200, 3800], 330, 60);
    cerca(m.usdHa, 1095);
    assert.ok(m.rango);
    cerca(m.rango![0], 996);
    cerca(m.rango![1], 1194);
    assert.equal(margen(3500, null, 330, 60).rango, null);
  });

  it("kg de soja que paga una diferencia de costo", () => {
    cerca(kgEquivalentes(16.35, 327), 50);
  });
});

describe("cambiosDeOrden", () => {
  it("vacío si el orden por margen es el mismo", () => {
    const m = new Map([
      ["A", 900],
      ["B", 800],
    ]);
    assert.deepEqual(cambiosDeOrden(["A", "B"], m), []);
  });

  it("marca a los cultivares que cambian de puesto", () => {
    const m = new Map([
      ["A", 900],
      ["B", 950],
      ["C", 700],
    ]);
    assert.deepEqual(cambiosDeOrden(["A", "B", "C"], m), [
      { cultivar: "A", puestoRinde: 1, puestoMargen: 2 },
      { cultivar: "B", puestoRinde: 2, puestoMargen: 1 },
    ]);
  });
});
