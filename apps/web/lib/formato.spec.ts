import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  campanaAnterior,
  fmtCampana,
  fmtCoord,
  fmtDecimal,
  fmtKgHa,
  parseNumero,
  ultimaCampanaCosechada,
} from "./formato";

describe("formato es-AR", () => {
  it("punto de miles y coma decimal", () => {
    assert.equal(fmtKgHa(3303), "3.303 kg/ha");
    assert.equal(fmtDecimal(0.876, 2), "0,88");
    assert.equal(fmtCoord(-33.89), "−33,8900");
  });

  it("campañas cortas", () => {
    assert.equal(fmtCampana("2023/24"), "23/24");
    assert.equal(campanaAnterior("2000/01"), "1999/00");
  });

  it("la última campaña cosechada cambia en julio", () => {
    assert.equal(ultimaCampanaCosechada(new Date(2026, 10, 28)), "2025/26");
    assert.equal(ultimaCampanaCosechada(new Date(2026, 3, 1)), "2024/25");
  });
});

describe("parseNumero", () => {
  it("acepta coma o punto decimal", () => {
    assert.equal(parseNumero("-33,89"), -33.89);
    assert.equal(parseNumero("-33.89"), -33.89);
    assert.equal(parseNumero("−60,5"), -60.5);
  });

  it("entiende el punto de miles", () => {
    assert.equal(parseNumero("3.450"), 3450);
    assert.equal(parseNumero("3.450,5"), 3450.5);
    assert.equal(parseNumero("3450"), 3450);
  });

  it("rechaza lo que no es número", () => {
    assert.equal(parseNumero(""), null);
    assert.equal(parseNumero("abc"), null);
    assert.equal(parseNumero("1,2,3"), null);
  });
});
