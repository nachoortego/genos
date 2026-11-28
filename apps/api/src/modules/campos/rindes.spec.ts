import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { campanaValida, ordenarRindes, problemaEnRindes, ultimaCampanaCosechada } from "./rindes";

describe("campanaValida", () => {
  it("acepta el formato de SoyVAR", () => {
    assert.equal(campanaValida("2023/24"), true);
    assert.equal(campanaValida("1999/00"), true);
  });

  it("rechaza años que no son consecutivos o mal escritos", () => {
    assert.equal(campanaValida("2023/25"), false);
    assert.equal(campanaValida("23/24"), false);
    assert.equal(campanaValida("2023-24"), false);
    assert.equal(campanaValida("1970/71"), false);
  });
});

describe("problemaEnRindes", () => {
  it("sin problemas devuelve null", () => {
    assert.equal(
      problemaEnRindes([
        { campana: "2023/24", epoca: "primera", rindeKgHa: 3500 },
        { campana: "2023/24", epoca: "segunda", rindeKgHa: 2600 },
      ]),
      null,
    );
  });

  it("marca una campaña repetida en la misma época", () => {
    const p = problemaEnRindes([
      { campana: "2023/24", epoca: "primera", rindeKgHa: 3500 },
      { campana: "2023/24", epoca: "primera", rindeKgHa: 3400 },
    ]);
    assert.match(p ?? "", /dos veces/);
  });

  it("marca una campaña inválida", () => {
    assert.match(
      problemaEnRindes([{ campana: "2023/25", epoca: "primera", rindeKgHa: 1 }]) ?? "",
      /no es válida/,
    );
  });
});

describe("campañas futuras", () => {
  const hoy = new Date(2026, 10, 28);

  it("la última cosechada en noviembre de 2026 es 2025/26", () => {
    assert.equal(ultimaCampanaCosechada(hoy), "2025/26");
    assert.equal(ultimaCampanaCosechada(new Date(2026, 4, 1)), "2024/25");
  });

  it("rechaza una campaña que todavía no se cosechó", () => {
    assert.match(
      problemaEnRindes([{ campana: "2026/27", epoca: "primera", rindeKgHa: 3000 }], hoy) ?? "",
      /todavía no se cosechó/,
    );
    assert.equal(
      problemaEnRindes([{ campana: "2025/26", epoca: "primera", rindeKgHa: 3000 }], hoy),
      null,
    );
  });
});

describe("ordenarRindes", () => {
  it("de la más reciente a la más vieja, primera antes que segunda", () => {
    const orden = ordenarRindes([
      { campana: "2022/23", epoca: "primera", rindeKgHa: 1 },
      { campana: "2024/25", epoca: "segunda", rindeKgHa: 2 },
      { campana: "2024/25", epoca: "primera", rindeKgHa: 3 },
    ]).map((r) => r.rindeKgHa);
    assert.deepEqual(orden, [3, 2, 1]);
  });
});
