import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { campanaValida, ordenarRindes, problemaEnRindes } from "./rindes";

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
